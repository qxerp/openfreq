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
  queryEnterpriseConnector,
} from '../../utils/enterprise-connector';

async function readDeviceId(): Promise<string> {
  const identityPath = path.join(app.getPath('userData'), 'clawx-device-identity.json');
  const identity = await loadOrCreateDeviceIdentity(identityPath);
  return identity.deviceId;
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

  if (url.pathname === '/api/workbench/enterprise-access/session' && req.method === 'POST') {
    const body = await parseJsonBody<{ organizationName?: string; accountName?: string }>(req);
    const settings = await getAllSettings();
    const loggedInAt = new Date().toISOString();
    const accessToken = `ent-${Date.now().toString(36)}`;
    const nextEvent = createEnterpriseAuditEvent(
      settings,
      'login',
      body.organizationName?.trim() || 'enterprise',
      'Issued local placeholder enterprise access token',
    );
    const nextState = {
      ...settings.enterpriseAccess,
      organizationName: body.organizationName?.trim() || settings.enterpriseAccess.organizationName,
      accountName: body.accountName?.trim() || settings.enterpriseAccess.accountName,
      loggedIn: true,
      loggedInAt,
      accessToken,
      tokenIssuedAt: loggedInAt,
      tokenExpiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/session' && req.method === 'DELETE') {
    const settings = await getAllSettings();
    const nextEvent = createEnterpriseAuditEvent(
      settings,
      'logout',
      settings.enterpriseAccess.organizationName || 'enterprise',
      'Cleared local placeholder enterprise access token',
    );
    const nextState = {
      ...settings.enterpriseAccess,
      loggedIn: false,
      loggedInAt: null,
      accessToken: null,
      tokenIssuedAt: null,
      tokenExpiresAt: null,
      auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/device' && req.method === 'POST') {
    const body = await parseJsonBody<{ registered?: boolean }>(req);
    const settings = await getAllSettings();
    const registered = body.registered !== false;
    const at = registered ? new Date().toISOString() : null;
    const nextEvent = createEnterpriseAuditEvent(
      settings,
      registered ? 'device-register' : 'device-revoke',
      await readDeviceId(),
      registered ? 'Marked current device as trusted' : 'Revoked trusted device marker',
    );
    const nextState = {
      ...settings.enterpriseAccess,
      deviceRegistered: registered,
      deviceRegisteredAt: at,
      auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/token/refresh' && req.method === 'POST') {
    const settings = await getAllSettings();
    const now = new Date().toISOString();
    const nextEvent = createEnterpriseAuditEvent(
      settings,
      'token-refresh',
      settings.enterpriseAccess.organizationName || 'enterprise',
      'Refreshed local placeholder enterprise access token',
    );
    const nextState = {
      ...settings.enterpriseAccess,
      accessToken: `ent-${Date.now().toString(36)}`,
      tokenIssuedAt: now,
      tokenExpiresAt: new Date(Date.now() + 8 * 60 * 60 * 1000).toISOString(),
      auditEvents: [nextEvent, ...settings.enterpriseAccess.auditEvents].slice(0, 20),
    };
    await setSetting('enterpriseAccess', nextState);
    sendJson(res, 200, { success: true, state: nextState });
    return true;
  }

  if (url.pathname === '/api/workbench/enterprise-access/connectors' && req.method === 'POST') {
    const body = await parseJsonBody<{
      service?: AppSettings['enterpriseAccess']['connectors'][number]['service'];
      connect?: boolean;
      endpoint?: string;
      transportMode?: AppSettings['enterpriseAccess']['connectors'][number]['transportMode'];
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

    sendJson(res, 200, {
      success: true,
      result: await queryEnterpriseConnector(settings, service),
    });
    return true;
  }

  return false;
}
