import path from 'node:path';
import type { IncomingMessage, ServerResponse } from 'http';
import { app } from 'electron';
import type { HostApiContext } from '../context';
import { parseJsonBody, sendJson } from '../route-utils';
import { getPort } from '../../utils/config';
import { loadOrCreateDeviceIdentity } from '../../utils/device-identity';
import { getAllSettings, setSetting, type AppSettings } from '../../utils/store';
import { normalizeWorkbenchMode } from '../../../src/lib/workspace-persona';
import {
  createEmptyExcelCompanionState,
  createExcelCompanionErrorState,
  markExcelCompanionAction,
  parseExcelCompanionFile,
} from '../../utils/excel-companion';
import {
  createEnterpriseAuditEvent,
} from '../../utils/enterprise-connector';
import { resolveEnterpriseConnectorRequestUrl } from '../../utils/enterprise-transport';
import {
  applyResearchServerRuntimeToEnterpriseAccess,
  checkResearchServerHealth,
  requestResearchServer,
} from '../../utils/research-server';

function inferEnterpriseAuthStatus(errorMessage: string): boolean | null {
  const normalized = errorMessage.toLowerCase();
  if (
    normalized.includes('401')
    || normalized.includes('403')
    || normalized.includes('unauthorized')
    || normalized.includes('forbidden')
  ) {
    return false;
  }

  return null;
}

function inferEnterpriseReachability(errorMessage: string): boolean {
  const normalized = errorMessage.toLowerCase();
  if (
    normalized.includes('401')
    || normalized.includes('403')
    || normalized.includes('unauthorized')
    || normalized.includes('forbidden')
  ) {
    return true;
  }

  return !(
    normalized.includes('econnrefused')
    || normalized.includes('enotfound')
    || normalized.includes('etimedout')
    || normalized.includes('fetch failed')
  );
}

function buildEnterpriseTestSuggestions(
  connector: AppSettings['enterpriseAccess']['connectors'][number],
  errorMessage?: string,
): string[] {
  const suggestions: string[] = [];
  const normalizedError = (errorMessage ?? '').toLowerCase();

  if (connector.transportMode === 'http' && connector.endpoint.trim().length === 0) {
    suggestions.push('填写可访问的 HTTP endpoint，再重新测试连接。');
  }
  if (connector.transportMode === 'http' && connector.authHeaderName.trim().length > 0 && !connector.authToken?.trim()) {
    suggestions.push(`当前已配置鉴权头 ${connector.authHeaderName}，但静态 token 为空。`);
  }
  if (connector.queryParamsJson.trim().length > 0) {
    try {
      JSON.parse(connector.queryParamsJson);
    } catch {
      suggestions.push('修正 Query params JSON 格式，必须是合法 JSON 对象。');
    }
  }
  if (connector.extraHeadersJson.trim().length > 0) {
    try {
      JSON.parse(connector.extraHeadersJson);
    } catch {
      suggestions.push('修正 Extra headers JSON 格式，必须是合法 JSON 对象。');
    }
  }
  if (
    normalizedError.includes('401')
    || normalizedError.includes('403')
    || normalizedError.includes('unauthorized')
    || normalizedError.includes('forbidden')
  ) {
    suggestions.push('检查 auth header、静态 token、企业账号权限是否匹配当前 connector。');
  }
  if (
    normalizedError.includes('econnrefused')
    || normalizedError.includes('enotfound')
    || normalizedError.includes('etimedout')
    || normalizedError.includes('fetch failed')
  ) {
    suggestions.push('检查 endpoint、request path、代理配置和企业网络连通性。');
  }
  if (connector.requestPath.trim().length > 0 && !connector.requestPath.trim().startsWith('/')) {
    suggestions.push('建议 request path 以 / 开头，避免和基础 endpoint 拼接后路径不符合预期。');
  }

  if (!suggestions.length) {
    suggestions.push('当前配置未发现明显静态问题，可继续用预览返回数据验证业务 payload。');
  }

  return suggestions;
}

function buildEnterpriseTestStages(args: {
  connector: AppSettings['enterpriseAccess']['connectors'][number];
  requestUrl: string | null;
  reachable: boolean;
  authenticated: boolean | null;
  errorMessage?: string;
}): Array<{
  key: 'network' | 'auth' | 'payload';
  label: string;
  status: 'success' | 'error' | 'warning';
  detail: string;
}> {
  const { connector, requestUrl, reachable, authenticated, errorMessage } = args;
  const normalizedError = (errorMessage ?? '').toLowerCase();

  const networkStage = {
    key: 'network' as const,
    label: '基础连通',
    status: reachable ? 'success' as const : 'error' as const,
    detail: reachable
      ? (connector.transportMode === 'http'
          ? `已成功访问 ${requestUrl ?? connector.endpoint}`
          : 'Mock transport 无需网络访问')
      : '未能建立到目标 endpoint 的稳定连接',
  };

  const authStage = {
    key: 'auth' as const,
    label: '鉴权校验',
    status: authenticated === false ? 'error' as const : authenticated === true ? 'success' as const : 'warning' as const,
    detail: authenticated === false
      ? '服务端返回了鉴权失败信号，请检查 token、header 和账号权限'
      : authenticated === true
        ? '当前鉴权配置已通过'
        : connector.transportMode === 'mock'
          ? 'Mock transport 不执行真实鉴权'
          : '暂未拿到明确的鉴权结论，可结合错误详情继续排查',
  };

  const payloadStage = {
    key: 'payload' as const,
    label: '业务 Payload',
    status: errorMessage
      ? (normalizedError.includes('json') || normalizedError.includes('payload') ? 'error' as const : 'warning' as const)
      : 'success' as const,
    detail: errorMessage
      ? '连接已建立，但业务响应或返回结构仍需进一步确认'
      : '已拿到可用响应，可继续用预览返回数据验证业务字段',
  };

  return [networkStage, authStage, payloadStage];
}

async function readDeviceId(): Promise<string> {
  const identityPath = path.join(app.getPath('userData'), 'clawx-device-identity.json');
  const identity = await loadOrCreateDeviceIdentity(identityPath);
  return identity.deviceId;
}

async function syncEnterpriseAccessFromResearchServer(
  settings: AppSettings,
): Promise<AppSettings['enterpriseAccess']> {
  const runtime = await requestResearchServer<{
    session: {
      organizationName: string;
      accountName: string;
      accessToken: string;
      issuedAt: string;
      expiresAt: string;
    } | null;
    device: {
      deviceId: string;
      registered: boolean;
      registeredAt: string | null;
    };
    connectors: Array<{
      service: AppSettings['enterpriseAccess']['connectors'][number]['service'];
      label: string;
      status: AppSettings['enterpriseAccess']['connectors'][number]['status'];
      endpoint: string;
      lastCheckedAt: string | null;
      lastError: string | null;
    }>;
    auditEvents: AppSettings['enterpriseAccess']['auditEvents'];
  }>(settings, '/api/runtime');

  const nextState = applyResearchServerRuntimeToEnterpriseAccess(settings, runtime);
  await setSetting('enterpriseAccess', nextState);
  return nextState;
}

async function syncResearchContextToResearchServer(
  settings: AppSettings,
  nextState: AppSettings['researchContext'],
): Promise<void> {
  try {
    await requestResearchServer(settings, '/api/research-context', {
      method: 'PUT',
      body: JSON.stringify({
        activeExcelContext: nextState.activeExcelContext
          ? {
              workbookName: nextState.activeExcelContext.workbookName,
              sheetName: nextState.activeExcelContext.sheetName,
              summary: nextState.activeExcelContext.fileName || nextState.activeExcelContext.workbookName,
            }
          : null,
        activeMaterialIds: nextState.activeMaterialIds,
      }),
    });
  } catch {
    // Keep local workbench context usable even when the external service is unavailable.
  }
}

export async function handleWorkbenchRoutes(
  req: IncomingMessage,
  res: ServerResponse,
  url: URL,
  ctx: HostApiContext,
): Promise<boolean> {
  if (url.pathname === '/api/workbench/runtime' && req.method === 'GET') {
    const settings = await getAllSettings();
    const activeMaterials = settings.learningMaterials.filter((material) => (
      settings.researchContext.activeMaterialIds.includes(material.id)
    ));
    sendJson(res, 200, {
      mode: normalizeWorkbenchMode(settings.workbenchMode),
      gateway: ctx.gatewayManager.getStatus(),
      desktopBridge: {
        hostApiBaseUrl: `http://127.0.0.1:${getPort('CLAWX_HOST_API')}`,
        excelAddinBridgeToken: settings.excelAddinBridgeToken,
        pairingCode: settings.excelAddinPairingCode,
      },
      excelCompanion: settings.excelCompanion,
      learningMaterials: settings.learningMaterials,
      researchContext: {
        ...settings.researchContext,
        activeMaterials,
      },
      enterpriseAccess: settings.enterpriseAccess,
      device: {
        deviceId: await readDeviceId(),
      },
    });
    return true;
  }

  if (url.pathname === '/api/workbench/mode' && req.method === 'PUT') {
    const body = await parseJsonBody<{ value?: string }>(req);
    const nextMode = normalizeWorkbenchMode(body.value);
    await setSetting('workbenchMode', nextMode);
    sendJson(res, 200, { success: true, value: nextMode });
    return true;
  }

  if (url.pathname === '/api/workbench/excel-companion' && req.method === 'PUT') {
    const body = await parseJsonBody<Partial<AppSettings['excelCompanion']>>(req);
    const settings = await getAllSettings();
    const nextState = {
      ...settings.excelCompanion,
      ...body,
    };
    await setSetting('excelCompanion', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/excel-companion/import' && req.method === 'POST') {
    const body = await parseJsonBody<{ base64?: string; fileName?: string }>(req);
    const fileName = body.fileName?.trim() ?? '';
    const base64 = body.base64?.trim() ?? '';
    const importedAt = new Date().toISOString();

    if (!fileName || !base64) {
      sendJson(res, 400, {
        success: false,
        error: 'base64 and fileName are required',
      });
      return true;
    }

    try {
      const buffer = Buffer.from(base64, 'base64');
      const nextState = parseExcelCompanionFile(fileName, buffer, importedAt);
      await setSetting('excelCompanion', nextState);
      sendJson(res, 200, { success: true, state: nextState });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Excel 文件解析失败。';
      const nextState = createExcelCompanionErrorState(fileName, importedAt, message);
      await setSetting('excelCompanion', nextState);
      sendJson(res, 200, { success: false, state: nextState, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/excel-companion/clear' && req.method === 'POST') {
    const nextState = {
      ...createEmptyExcelCompanionState(),
      lastAction: 'clear' as const,
    };
    await setSetting('excelCompanion', nextState);
    const settings = await getAllSettings();
    if (settings.researchContext.activeExcelContext?.source === 'desktop-file') {
      await setSetting('researchContext', {
        ...settings.researchContext,
        activeExcelContext: null,
      });
    }
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/excel-companion/action' && req.method === 'POST') {
    const body = await parseJsonBody<{ action?: AppSettings['excelCompanion']['lastAction'] }>(req);
    const action = body.action;
    if (!action) {
      sendJson(res, 400, { success: false, error: 'action is required' });
      return true;
    }
    const settings = await getAllSettings();
    const nextState = markExcelCompanionAction(settings.excelCompanion, action);
    await setSetting('excelCompanion', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/excel-companion/select-sheet' && req.method === 'POST') {
    const body = await parseJsonBody<{ sheetName?: string }>(req);
    const sheetName = body.sheetName?.trim();
    if (!sheetName) {
      sendJson(res, 400, { success: false, error: 'sheetName is required' });
      return true;
    }

    const settings = await getAllSettings();
    const targetPreview = settings.excelCompanion.previews.find((entry) => entry.sheetName === sheetName);
    if (!targetPreview) {
      sendJson(res, 404, { success: false, error: 'sheet not found' });
      return true;
    }

    const nextState = {
      ...settings.excelCompanion,
      selectedSheetName: targetPreview.sheetName,
      analysisScope: 'worksheet' as const,
      rangeStartRow: 1,
      rangeEndRow: targetPreview.rows.length,
      preview: targetPreview,
    };
    await setSetting('excelCompanion', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/context' && req.method === 'PUT') {
    const body = await parseJsonBody<Partial<AppSettings['researchContext']>>(req);
    const settings = await getAllSettings();
    const nextState = {
      ...settings.researchContext,
      ...body,
      activeMaterialIds: Array.isArray(body.activeMaterialIds)
        ? body.activeMaterialIds.filter((value): value is string => typeof value === 'string' && value.trim().length > 0)
        : settings.researchContext.activeMaterialIds,
    };
    await setSetting('researchContext', nextState);
    await syncResearchContextToResearchServer(settings, nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/excel-addin/pair' && req.method === 'POST') {
    const body = await parseJsonBody<{ pairingCode?: string }>(req);
    const settings = await getAllSettings();
    const pairingCode = body.pairingCode?.trim().toUpperCase() ?? '';

    if (!pairingCode || pairingCode !== settings.excelAddinPairingCode) {
      sendJson(res, 401, { success: false, error: 'Invalid pairing code' });
      return true;
    }

    sendJson(res, 200, {
      success: true,
      desktopBridge: {
        hostApiBaseUrl: `http://127.0.0.1:${getPort('CLAWX_HOST_API')}`,
        excelAddinBridgeToken: settings.excelAddinBridgeToken,
      },
    });
    return true;
  }

  if (url.pathname === '/api/workbench/context/clear' && req.method === 'POST') {
    const settings = await getAllSettings();
    const nextState = {
      ...settings.researchContext,
      activeExcelContext: null,
      activeMaterialIds: [],
    };
    await setSetting('researchContext', nextState);
    await syncResearchContextToResearchServer(settings, nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access' && req.method === 'PUT') {
    const body = await parseJsonBody<Partial<AppSettings['enterpriseAccess']>>(req);
    const settings = await getAllSettings();
    const nextState = {
      ...settings.enterpriseAccess,
      ...body,
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/health' && req.method === 'GET') {
    try {
      const settings = await getAllSettings();
      const result = await checkResearchServerHealth(settings);
      sendJson(res, 200, {
        success: true,
        result,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'research server health check failed';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/session' && req.method === 'POST') {
    try {
      const body = await parseJsonBody<{ organizationName?: string; accountName?: string }>(req);
      const settings = await getAllSettings();
      await requestResearchServer(settings, '/api/auth/session', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, { success: true, state: nextState });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'enterprise login failed';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/session' && req.method === 'DELETE') {
    try {
      const settings = await getAllSettings();
      await requestResearchServer(settings, '/api/auth/session', {
        method: 'DELETE',
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, { success: true, state: nextState });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'enterprise logout failed';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/device' && req.method === 'POST') {
    try {
      const body = await parseJsonBody<{ registered?: boolean }>(req);
      const settings = await getAllSettings();
      await requestResearchServer(settings, body.registered === false ? '/api/devices/revoke' : '/api/devices/register', {
        method: 'POST',
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, { success: true, state: nextState });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'device registration update failed';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/token/refresh' && req.method === 'POST') {
    try {
      const settings = await getAllSettings();
      await requestResearchServer(settings, '/api/auth/session/refresh', {
        method: 'POST',
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, { success: true, state: nextState });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'token refresh failed';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/connectors' && req.method === 'POST') {
    const body = await parseJsonBody<{
      service?: AppSettings['enterpriseAccess']['connectors'][number]['service'];
      connect?: boolean;
      endpoint?: string;
      requestPath?: string;
      queryParamsJson?: string;
      transportMode?: AppSettings['enterpriseAccess']['connectors'][number]['transportMode'];
      authHeaderName?: string;
      authToken?: string | null;
      extraHeadersJson?: string;
    }>(req);
    const settings = await getAllSettings();
    const service = body.service;
    if (!service) {
      sendJson(res, 400, { success: false, error: 'service is required' });
      return true;
    }
    const connect = body.connect !== false;
    const now = new Date().toISOString();
    const nextConnectors = settings.enterpriseAccess.connectors.map((connector) => (
      connector.service === service
        ? {
            ...connector,
            transportMode: body.transportMode ?? connector.transportMode,
            status: connect ? 'connected' as const : 'idle' as const,
            endpoint: typeof body.endpoint === 'string' && body.endpoint.trim().length > 0
              ? body.endpoint.trim()
              : connector.endpoint,
            requestPath: typeof body.requestPath === 'string'
              ? body.requestPath.trim()
              : connector.requestPath,
            queryParamsJson: typeof body.queryParamsJson === 'string'
              ? body.queryParamsJson
              : connector.queryParamsJson,
            authHeaderName: typeof body.authHeaderName === 'string' && body.authHeaderName.trim().length > 0
              ? body.authHeaderName.trim()
              : connector.authHeaderName,
            authToken: typeof body.authToken === 'string'
              ? (body.authToken.trim().length > 0 ? body.authToken.trim() : null)
              : connector.authToken,
            extraHeadersJson: typeof body.extraHeadersJson === 'string'
              ? body.extraHeadersJson
              : connector.extraHeadersJson,
            lastCheckedAt: now,
            lastError: null,
          }
        : connector
    ));
    const targetConnector = nextConnectors.find((connector) => connector.service === service);
    const nextEvent = createEnterpriseAuditEvent(
      settings,
      connect ? 'connector-connect' : 'connector-disconnect',
      service,
      connect
        ? `Connected placeholder proxy for ${targetConnector?.label || service}`
        : `Disconnected placeholder proxy for ${targetConnector?.label || service}`,
    );
    const nextState = {
      ...settings.enterpriseAccess,
      connectors: nextConnectors,
      auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/query' && req.method === 'POST') {
    const body = await parseJsonBody<{ service?: AppSettings['enterpriseAccess']['connectors'][number]['service'] }>(req);
    const settings = await getAllSettings();
    const service = body.service;
    if (!service) {
      sendJson(res, 400, { success: false, error: 'service is required' });
      return true;
    }

    const connector = settings.enterpriseAccess.connectors.find((item) => item.service === service);
    if (!connector || connector.status !== 'connected') {
      sendJson(res, 409, { success: false, error: 'connector is not connected' });
      return true;
    }

    try {
      const result = await requestResearchServer<{
        service: AppSettings['enterpriseAccess']['connectors'][number]['service'];
        generatedAt: string;
        summary: string;
        payload: Record<string, unknown>;
      }>(settings, `/api/connectors/${service}/query`, {
        method: 'POST',
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, {
        success: true,
        result,
        state: nextState,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'enterprise connector query failed';
      const checkedAt = new Date().toISOString();
      const nextConnectors = settings.enterpriseAccess.connectors.map((item) => (
        item.service === service
          ? {
              ...item,
              status: 'error' as const,
              lastCheckedAt: checkedAt,
              lastError: message,
            }
          : item
      ));
      const nextEvent = createEnterpriseAuditEvent(
        settings,
        'connector-query-error',
        service,
        `Failed to fetch ${connector.label} response: ${message}`,
      );
      const nextState = {
        ...settings.enterpriseAccess,
        connectors: nextConnectors,
        auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
      };
      await setSetting('enterpriseAccess', nextState);
      sendJson(res, 502, {
        success: false,
        error: message,
        state: nextState,
      });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/test' && req.method === 'POST') {
    const body = await parseJsonBody<{ service?: AppSettings['enterpriseAccess']['connectors'][number]['service'] }>(req);
    const settings = await getAllSettings();
    const service = body.service;
    if (!service) {
      sendJson(res, 400, { success: false, error: 'service is required' });
      return true;
    }

    const connector = settings.enterpriseAccess.connectors.find((item) => item.service === service);
    if (!connector) {
      sendJson(res, 404, { success: false, error: 'connector not found' });
      return true;
    }

    const checkedAt = new Date().toISOString();
    const requestUrl = connector.transportMode === 'http'
      ? resolveEnterpriseConnectorRequestUrl(connector)
      : null;

    try {
      const remoteResult = await requestResearchServer<{
        service: AppSettings['enterpriseAccess']['connectors'][number]['service'];
        reachable: boolean;
        authenticated: boolean | null;
        checkedAt: string;
        detail: string;
      }>(settings, `/api/connectors/${service}/test`, {
        method: 'POST',
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, {
        success: true,
        state: nextState,
        result: {
          service,
          transportMode: connector.transportMode,
          requestUrl,
          reachable: remoteResult.reachable,
          authenticated: remoteResult.authenticated,
          checkedAt: remoteResult.checkedAt,
          detail: remoteResult.detail,
          suggestions: buildEnterpriseTestSuggestions(connector),
          stages: buildEnterpriseTestStages({
            connector,
            requestUrl,
            reachable: remoteResult.reachable,
            authenticated: remoteResult.authenticated,
          }),
        },
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'enterprise connector test failed';
      const nextConnectors = settings.enterpriseAccess.connectors.map((item) => (
        item.service === service
          ? {
              ...item,
              status: 'error' as const,
              lastCheckedAt: checkedAt,
              lastError: message,
            }
          : item
      ));
      const detail = connector.transportMode === 'http'
        ? `Connection test failed for ${connector.label} via ${requestUrl}: ${message}`
        : `Connection test failed for ${connector.label}: ${message}`;
      const nextEvent = createEnterpriseAuditEvent(
        settings,
        'connector-test-error',
        service,
        detail,
      );
      const nextState = {
        ...settings.enterpriseAccess,
        connectors: nextConnectors,
        auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
      };
      await setSetting('enterpriseAccess', nextState);
      sendJson(res, 502, {
        success: false,
        error: message,
        state: nextState,
        result: {
          service,
          transportMode: connector.transportMode,
          requestUrl,
          reachable: inferEnterpriseReachability(message),
          authenticated: inferEnterpriseAuthStatus(message),
          checkedAt,
          detail,
          suggestions: buildEnterpriseTestSuggestions(connector, message),
          stages: buildEnterpriseTestStages({
            connector,
            requestUrl,
            reachable: inferEnterpriseReachability(message),
            authenticated: inferEnterpriseAuthStatus(message),
            errorMessage: message,
          }),
        },
      });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/templates' && req.method === 'GET') {
    try {
      const settings = await getAllSettings();
      const result = await requestResearchServer<{
        templates: Array<{
          id: string;
          name: string;
          scope: 'team' | 'personal';
          version: number;
        }>;
      }>(settings, '/api/templates');
      sendJson(res, 200, {
        success: true,
        templates: result.templates,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'failed to load templates';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/reports' && req.method === 'GET') {
    try {
      const settings = await getAllSettings();
      const result = await requestResearchServer<{
        reports: Array<{
          id: string;
          title: string;
          templateId: string;
          status: 'draft' | 'ready';
          generatedAt: string;
          contextSnapshot: Record<string, unknown>;
        }>;
        distributionJobs: Array<{
          id: string;
          reportId: string;
          channel: string;
          target: string;
          status: 'queued' | 'sent';
          scheduledAt: string;
        }>;
      }>(settings, '/api/reports');
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, {
        success: true,
        state: nextState,
        reports: result.reports,
        distributionJobs: result.distributionJobs,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'failed to load reports';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/reports/generate' && req.method === 'POST') {
    try {
      const body = await parseJsonBody<{
        title?: string;
        templateId?: string;
        distributionTargets?: Array<{
          channel?: string;
          target?: string;
        }>;
      }>(req);
      const settings = await getAllSettings();
      const result = await requestResearchServer<{
        report: {
          id: string;
          title: string;
          templateId: string;
          status: 'draft' | 'ready';
          generatedAt: string;
          contextSnapshot: Record<string, unknown>;
        };
        distributionJobs: Array<{
          id: string;
          reportId: string;
          channel: string;
          target: string;
          status: 'queued' | 'sent';
          scheduledAt: string;
        }>;
      }>(settings, '/api/reports/generate', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      const nextState = await syncEnterpriseAccessFromResearchServer(await getAllSettings());
      sendJson(res, 200, {
        success: true,
        state: nextState,
        report: result.report,
        distributionJobs: result.distributionJobs,
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'failed to generate report';
      sendJson(res, 502, { success: false, error: message });
    }
    return true;
  }

  return false;
}
