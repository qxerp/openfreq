import { useEffect, useState } from 'react';
import { Building2, FileStack, LaptopMinimal, LogIn, LogOut, RefreshCcw, ShieldCheck, ShieldOff, Waypoints } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { hostApiFetch } from '@/lib/host-api';
import type {
  EnterpriseAccessState,
  EnterpriseConnectorMockResult,
  EnterpriseConnectorTestResult,
} from '@/types/workbench';
import { toast } from 'sonner';

type RuntimeResponse = {
  enterpriseAccess: EnterpriseAccessState;
  researchContext?: {
    activeExcelContext?: {
      workbookName?: string;
      sheetName?: string;
    } | null;
    activeMaterialIds?: string[];
  };
  device: {
    deviceId: string;
  };
};

type QueryConnectorResponse = {
  state: EnterpriseAccessState;
  result: EnterpriseConnectorMockResult;
};

type TestConnectorResponse = {
  state: EnterpriseAccessState;
  result: EnterpriseConnectorTestResult;
};

type EnterpriseTemplate = {
  id: string;
  name: string;
  scope: 'team' | 'personal';
  version: number;
};

type GeneratedReport = {
  id: string;
  title: string;
  templateId: string;
  status: 'draft' | 'ready';
  generatedAt: string;
  contextSnapshot: {
    activeEnterpriseDatasetIds?: string[];
    activeMaterialIds?: string[];
  };
};

type DistributionJob = {
  id: string;
  reportId: string;
  channel: string;
  target: string;
  status: 'queued' | 'sent';
  scheduledAt: string;
};

type ReportsResponse = {
  state: EnterpriseAccessState;
  reports: GeneratedReport[];
  distributionJobs: DistributionJob[];
};

type GenerateReportResponse = {
  state: EnterpriseAccessState;
  report: GeneratedReport;
  distributionJobs: DistributionJob[];
};

type BackendHealthResponse = {
  result: {
    status: string;
    service: string;
    time: string;
  };
};

export interface EnterpriseQueryHighlight {
  label: string;
  value: string;
}

export interface EnterpriseConnectorPreset {
  title: string;
  requestPath: string;
  queryParamsJson: string;
  authHeaderName: string;
  extraHeadersJson: string;
  note: string;
}

function createDefaultEnterpriseAccessState(): EnterpriseAccessState {
  return {
    backendBaseUrl: 'http://127.0.0.1:8787',
    organizationName: '',
    accountName: '',
    loggedIn: false,
    loggedInAt: null,
    deviceRegistered: false,
    deviceRegisteredAt: null,
    accessToken: null,
    tokenIssuedAt: null,
    tokenExpiresAt: null,
    connectors: [],
    auditEvents: [],
  };
}

function normalizeEnterpriseAccessState(state?: Partial<EnterpriseAccessState> | null): EnterpriseAccessState {
  const baseState = createDefaultEnterpriseAccessState();
  return {
    ...baseState,
    ...state,
    connectors: Array.isArray(state?.connectors)
      ? state.connectors.map((connector) => ({
          ...connector,
          endpoint: connector.endpoint ?? '',
          requestPath: connector.requestPath ?? '',
          queryParamsJson: connector.queryParamsJson ?? '',
          authHeaderName: connector.authHeaderName ?? 'Authorization',
          authToken: connector.authToken ?? null,
          extraHeadersJson: connector.extraHeadersJson ?? '',
        }))
      : baseState.connectors,
    auditEvents: Array.isArray(state?.auditEvents) ? state.auditEvents : baseState.auditEvents,
  };
}

function normalizeEnterpriseTestResult(
  result: EnterpriseConnectorTestResult,
): EnterpriseConnectorTestResult {
  return {
    ...result,
    stages: Array.isArray(result.stages) ? result.stages : [],
    suggestions: Array.isArray(result.suggestions) ? result.suggestions : [],
  };
}

function resolveConnectorRequestUrl(
  connector: EnterpriseAccessState['connectors'][number],
): string | null {
  if (!connector.endpoint) {
    return null;
  }

  try {
    const url = new URL(connector.endpoint);
    if (connector.requestPath?.trim()) {
      url.pathname = connector.requestPath.trim().startsWith('/')
        ? connector.requestPath.trim()
        : `/${connector.requestPath.trim()}`;
    }
    if (connector.queryParamsJson.trim()) {
      const queryParams = JSON.parse(connector.queryParamsJson) as Record<string, unknown>;
      Object.entries(queryParams).forEach(([key, value]) => {
        if (value != null) {
          url.searchParams.set(key, String(value));
        }
      });
    }
    return url.toString();
  } catch {
    return connector.endpoint;
  }
}

function joinUniqueValues(values: string[]): string {
  const uniqueValues = values.filter((value, index) => value && values.indexOf(value) === index);
  return uniqueValues.join(' / ');
}

export function buildEnterpriseQueryHighlights(result: EnterpriseConnectorMockResult): EnterpriseQueryHighlight[] {
  const organizationName = typeof result.payload.organizationName === 'string'
    ? result.payload.organizationName
    : null;

  if (result.service === 'data-gateway' && Array.isArray(result.payload.datasets)) {
    const datasets = result.payload.datasets.filter((entry): entry is { freshness?: string } => (
      typeof entry === 'object' && entry !== null
    ));
    return [
      { label: '数据集数量', value: `${datasets.length}` },
      { label: '更新节奏', value: joinUniqueValues(datasets.map((entry) => typeof entry.freshness === 'string' ? entry.freshness : 'Unknown')) || 'Unknown' },
      { label: '组织', value: organizationName || 'Unknown' },
    ];
  }

  if (result.service === 'template-center' && Array.isArray(result.payload.templates)) {
    const templates = result.payload.templates.filter((entry): entry is { scope?: string; version?: number } => (
      typeof entry === 'object' && entry !== null
    ));
    const latestVersion = templates.reduce((maxVersion, entry) => (
      typeof entry.version === 'number' && entry.version > maxVersion ? entry.version : maxVersion
    ), 0);
    return [
      { label: '模板数量', value: `${templates.length}` },
      { label: '适用范围', value: joinUniqueValues(templates.map((entry) => typeof entry.scope === 'string' ? entry.scope : 'Unknown')) || 'Unknown' },
      { label: '最高版本', value: latestVersion > 0 ? `v${latestVersion}` : 'Unknown' },
    ];
  }

  if (result.service === 'report-service' && Array.isArray(result.payload.reports)) {
    const reports = result.payload.reports.filter((entry): entry is { status?: string } => (
      typeof entry === 'object' && entry !== null
    ));
    const readyCount = reports.filter((entry) => entry.status === 'ready').length;
    const draftCount = reports.filter((entry) => entry.status === 'draft').length;
    return [
      { label: '报告数量', value: `${reports.length}` },
      { label: 'Ready', value: `${readyCount}` },
      { label: 'Draft', value: `${draftCount}` },
    ];
  }

  return [
    { label: 'Payload 字段', value: `${Object.keys(result.payload).length}` },
    { label: '组织', value: organizationName || 'Unknown' },
  ];
}

export function getEnterpriseConnectorPreset(
  service: EnterpriseAccessState['connectors'][number]['service'],
): EnterpriseConnectorPreset {
  if (service === 'data-gateway') {
    return {
      title: 'Data Gateway 模板',
      requestPath: '/gateway/query',
      queryParamsJson: JSON.stringify({ tenant: 'metal', workspace: 'macro' }, null, 2),
      authHeaderName: 'X-API-Key',
      extraHeadersJson: JSON.stringify({ 'X-Workspace': 'macro-desk' }, null, 2),
      note: '适合先验证 tenant/workspace 型数据网关。',
    };
  }

  if (service === 'template-center') {
    return {
      title: 'Template Center 模板',
      requestPath: '/templates/query',
      queryParamsJson: JSON.stringify({ scope: 'team', channel: 'research' }, null, 2),
      authHeaderName: 'X-Template-Key',
      extraHeadersJson: JSON.stringify({ 'X-Template-Scope': 'team' }, null, 2),
      note: '适合模板中心或提示词服务的 team 级接入。',
    };
  }

  return {
    title: 'Report Service 模板',
    requestPath: '/reports/query',
    queryParamsJson: JSON.stringify({ queue: 'daily', format: 'summary' }, null, 2),
    authHeaderName: 'X-Report-Key',
    extraHeadersJson: JSON.stringify({ 'X-Report-Scope': 'desk' }, null, 2),
    note: '适合报告队列、分发中心或日报服务的 HTTP 接入。',
  };
}

function buildFallbackTestResult(
  connector: EnterpriseAccessState['connectors'][number],
  detail: string,
): EnterpriseConnectorTestResult {
  return {
    service: connector.service,
    transportMode: connector.transportMode,
    requestUrl: connector.transportMode === 'http' ? resolveConnectorRequestUrl(connector) : null,
    reachable: false,
    authenticated: null,
    checkedAt: new Date().toISOString(),
    detail,
    suggestions: [
      '已保存当前模板配置，但连接测试失败，请确认 endpoint、VPN 或企业网关是否可达。',
    ],
    stages: [
      { key: 'network', label: '基础连通', status: 'error', detail: '请求未完成，当前网络或网关地址不可达。' },
      { key: 'auth', label: '鉴权校验', status: 'warning', detail: '基础连通失败，暂时无法确认鉴权配置是否有效。' },
      { key: 'payload', label: '业务 Payload', status: 'warning', detail: '连接未建立，业务请求体尚未进入服务侧校验。' },
    ],
  };
}

function buildPendingTestResult(
  connector: EnterpriseAccessState['connectors'][number],
): EnterpriseConnectorTestResult {
  return {
    service: connector.service,
    transportMode: connector.transportMode,
    requestUrl: connector.transportMode === 'http' ? resolveConnectorRequestUrl(connector) : null,
    reachable: false,
    authenticated: null,
    checkedAt: new Date().toISOString(),
    detail: '正在测试连接，请等待返回结果或错误诊断。',
    suggestions: [
      '如果长时间没有返回，请优先确认当前 endpoint 是否能从本机直接访问。',
    ],
    stages: [
      { key: 'network', label: '基础连通', status: 'warning', detail: '正在发起连接测试。' },
      { key: 'auth', label: '鉴权校验', status: 'warning', detail: '等待基础连通完成后再校验鉴权头与 token。' },
      { key: 'payload', label: '业务 Payload', status: 'warning', detail: '等待连通和鉴权通过后再检查业务请求体。' },
    ],
  };
}

export function ResearchEnterpriseAccessPage() {
  const { t, i18n } = useTranslation('research');
  const [state, setState] = useState<EnterpriseAccessState>(createDefaultEnterpriseAccessState);
  const [deviceId, setDeviceId] = useState('');
  const [queryResult, setQueryResult] = useState<EnterpriseConnectorMockResult | null>(null);
  const [testResult, setTestResult] = useState<EnterpriseConnectorTestResult | null>(null);
  const [templates, setTemplates] = useState<EnterpriseTemplate[]>([]);
  const [reports, setReports] = useState<GeneratedReport[]>([]);
  const [distributionJobs, setDistributionJobs] = useState<DistributionJob[]>([]);
  const [reportDraft, setReportDraft] = useState({
    templateId: 'tpl-daily-brief',
    title: '',
    channel: 'enterprise-im',
    target: 'research-desk',
  });
  const [backendHealth, setBackendHealth] = useState<{
    reachable: boolean;
    detail: string;
    checkedAt: string | null;
  }>({
    reachable: false,
    detail: 'Pending',
    checkedAt: null,
  });
  const [contextHint, setContextHint] = useState('');
  const [isGeneratingReport, setIsGeneratingReport] = useState(false);
  const queryHighlights = queryResult ? buildEnterpriseQueryHighlights(queryResult) : [];
  const displayLocale = (i18n.resolvedLanguage || i18n.language).startsWith('ja')
    ? 'ja-JP'
    : (i18n.resolvedLanguage || i18n.language).startsWith('zh')
      ? 'zh-CN'
      : 'en-US';

  useEffect(() => {
    let cancelled = false;
    const loadBackendHealth = async () => {
      try {
        const result = await hostApiFetch<BackendHealthResponse>('/api/workbench/enterprise-access/health');
        if (!cancelled) {
          setBackendHealth({
            reachable: true,
            detail: `${result.result.service} · ${result.result.status}`,
            checkedAt: result.result.time,
          });
        }
      } catch (error) {
        if (!cancelled) {
          setBackendHealth({
            reachable: false,
            detail: error instanceof Error ? error.message : 'unreachable',
            checkedAt: new Date().toISOString(),
          });
        }
      }
    };

    void hostApiFetch<RuntimeResponse>('/api/workbench/runtime')
      .then((result) => {
        if (cancelled) return;
        setState(normalizeEnterpriseAccessState(result.enterpriseAccess));
        setDeviceId(result.device.deviceId);
        const workbookName = result.researchContext?.activeExcelContext?.workbookName;
        const sheetName = result.researchContext?.activeExcelContext?.sheetName;
        const materialCount = result.researchContext?.activeMaterialIds?.length ?? 0;
        setContextHint(
          workbookName
            ? `${workbookName}${sheetName ? ` / ${sheetName}` : ''} · ${materialCount} materials`
            : `${materialCount} materials`,
        );
      })
      .catch(() => {});
    void loadBackendHealth();

    void hostApiFetch<{ templates: EnterpriseTemplate[] }>('/api/workbench/enterprise-access/templates')
      .then((result) => {
        if (!cancelled) {
          setTemplates(result.templates);
          if (result.templates[0]) {
            setReportDraft((current) => ({
              ...current,
              templateId: current.templateId || result.templates[0].id,
            }));
          }
        }
      })
      .catch(() => {});

    void hostApiFetch<ReportsResponse>('/api/workbench/enterprise-access/reports')
      .then((result) => {
        if (!cancelled) {
          setState(normalizeEnterpriseAccessState(result.state));
          setReports(result.reports);
          setDistributionJobs(result.distributionJobs);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const createSession = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/session', {
      method: 'POST',
      body: JSON.stringify({
        organizationName: state.organizationName,
        accountName: state.accountName,
      }),
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success('已连接企业服务会话');
  };

  const clearSession = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/session', {
      method: 'DELETE',
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success('已退出企业服务会话');
  };

  const updateDeviceRegistration = async (registered: boolean) => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/device', {
      method: 'POST',
      body: JSON.stringify({ registered }),
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success(registered ? '已注册可信设备' : '已撤销可信设备');
  };

  const refreshToken = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/token/refresh', {
      method: 'POST',
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success('已刷新企业访问令牌');
  };

  const saveBackendBaseUrl = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access', {
      method: 'PUT',
      body: JSON.stringify({
        backendBaseUrl: state.backendBaseUrl,
      }),
    });
    setState(normalizeEnterpriseAccessState(result.state));
    try {
      const health = await hostApiFetch<BackendHealthResponse>('/api/workbench/enterprise-access/health');
      setBackendHealth({
        reachable: true,
        detail: `${health.result.service} · ${health.result.status}`,
        checkedAt: health.result.time,
      });
    } catch (error) {
      setBackendHealth({
        reachable: false,
        detail: error instanceof Error ? error.message : 'unreachable',
        checkedAt: new Date().toISOString(),
      });
    }
    toast.success('已保存企业服务地址');
  };

  const refreshBackendHealth = async () => {
    try {
      const result = await hostApiFetch<BackendHealthResponse>('/api/workbench/enterprise-access/health');
      setBackendHealth({
        reachable: true,
        detail: `${result.result.service} · ${result.result.status}`,
        checkedAt: result.result.time,
      });
      toast.success('已刷新后端健康状态');
    } catch (error) {
      const message = error instanceof Error ? error.message : 'backend unreachable';
      setBackendHealth({
        reachable: false,
        detail: message,
        checkedAt: new Date().toISOString(),
      });
      toast.error(message);
    }
  };

  const toggleConnector = async (service: EnterpriseAccessState['connectors'][number]['service'], connect: boolean) => {
    const connector = state.connectors.find((item) => item.service === service);
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/connectors', {
      method: 'POST',
      body: JSON.stringify({
        service,
        connect,
        endpoint: connector?.endpoint,
        requestPath: connector?.requestPath,
        queryParamsJson: connector?.queryParamsJson,
        transportMode: connector?.transportMode ?? 'mock',
        authHeaderName: connector?.authHeaderName,
        authToken: connector?.authToken,
        extraHeadersJson: connector?.extraHeadersJson,
      }),
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success(connect ? '已连接企业代理占位' : '已断开企业代理占位');
  };

  const updateConnectorConfig = async (
    service: EnterpriseAccessState['connectors'][number]['service'],
    patch: Partial<EnterpriseAccessState['connectors'][number]>,
  ) => {
    const connector = state.connectors.find((item) => item.service === service);
    if (!connector) {
      return null;
    }
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/connectors', {
      method: 'POST',
      body: JSON.stringify({
        service,
        connect: connector.status === 'connected',
        endpoint: patch.endpoint ?? connector.endpoint,
        requestPath: patch.requestPath ?? connector.requestPath,
        queryParamsJson: patch.queryParamsJson ?? connector.queryParamsJson,
        transportMode: patch.transportMode ?? connector.transportMode,
        authHeaderName: patch.authHeaderName ?? connector.authHeaderName,
        authToken: patch.authToken ?? connector.authToken,
        extraHeadersJson: patch.extraHeadersJson ?? connector.extraHeadersJson,
      }),
    });
    setState(normalizeEnterpriseAccessState(result.state));
    toast.success('已更新 connector transport 配置');
    return result.state;
  };

  const queryConnector = async (service: EnterpriseAccessState['connectors'][number]['service']) => {
    try {
      const result = await hostApiFetch<QueryConnectorResponse>('/api/workbench/enterprise-access/query', {
        method: 'POST',
        body: JSON.stringify({ service }),
      });
      setState(normalizeEnterpriseAccessState(result.state));
      setQueryResult(result.result);
      toast.success('已返回企业代理数据');
    } catch (error) {
      const runtimeError = error instanceof Error ? error.message : '企业代理查询失败';
      setState((current) => ({
        ...current,
        connectors: current.connectors.map((connector) => (
          connector.service === service
            ? {
                ...connector,
                status: 'error',
                lastCheckedAt: new Date().toISOString(),
                lastError: runtimeError,
              }
            : connector
        )),
      }));
      toast.error(runtimeError);
    }
  };

  const testConnector = async (
    service: EnterpriseAccessState['connectors'][number]['service'],
    optimisticConnector?: EnterpriseAccessState['connectors'][number],
  ) => {
    const connector = optimisticConnector ?? state.connectors.find((item) => item.service === service);
    if (connector) {
      setTestResult(buildPendingTestResult(connector));
    }
    try {
      const result = await hostApiFetch<TestConnectorResponse>('/api/workbench/enterprise-access/test', {
        method: 'POST',
        body: JSON.stringify({ service }),
      });
      setState(normalizeEnterpriseAccessState(result.state));
      setTestResult(normalizeEnterpriseTestResult(result.result));
      toast.success('连接测试通过');
    } catch (error) {
      const runtimeError = error instanceof Error ? error.message : '连接测试失败';
      if (connector) {
        setTestResult(buildFallbackTestResult(connector, runtimeError));
      }
      toast.error(runtimeError);
    }
  };

  const applyConnectorPreset = (service: EnterpriseAccessState['connectors'][number]['service']) => {
    const preset = getEnterpriseConnectorPreset(service);
    setState((current) => ({
      ...current,
      connectors: current.connectors.map((connector) => (
        connector.service === service
          ? {
              ...connector,
              transportMode: 'http',
              requestPath: preset.requestPath,
              queryParamsJson: preset.queryParamsJson,
              authHeaderName: preset.authHeaderName,
              extraHeadersJson: preset.extraHeadersJson,
            }
          : connector
      )),
    }));
    toast.success(`已应用 ${preset.title}`);
  };

  const applyConnectorPresetAndTest = async (service: EnterpriseAccessState['connectors'][number]['service']) => {
    const connector = state.connectors.find((item) => item.service === service);
    if (!connector) {
      return;
    }
    const preset = getEnterpriseConnectorPreset(service);
    const patch: Partial<EnterpriseAccessState['connectors'][number]> = {
      transportMode: 'http',
      requestPath: preset.requestPath,
      queryParamsJson: preset.queryParamsJson,
      authHeaderName: preset.authHeaderName,
      extraHeadersJson: preset.extraHeadersJson,
    };
    const optimisticConnector = {
      ...connector,
      ...patch,
    };

    setState((current) => ({
      ...current,
      connectors: current.connectors.map((item) => (
        item.service === service
          ? optimisticConnector
          : item
      )),
    }));

    try {
      await updateConnectorConfig(service, {
        endpoint: connector.endpoint,
        requestPath: preset.requestPath,
        queryParamsJson: preset.queryParamsJson,
        transportMode: 'http',
        authHeaderName: preset.authHeaderName,
        authToken: connector.authToken,
        extraHeadersJson: preset.extraHeadersJson,
      });
      await testConnector(service, optimisticConnector);
    } catch (error) {
      const runtimeError = error instanceof Error ? error.message : '模板应用并测试失败';
      toast.error(runtimeError);
    }
  };

  const refreshReports = async () => {
    const result = await hostApiFetch<ReportsResponse>('/api/workbench/enterprise-access/reports');
    setState(normalizeEnterpriseAccessState(result.state));
    setReports(result.reports);
    setDistributionJobs(result.distributionJobs);
  };

  const generateReport = async () => {
    setIsGeneratingReport(true);
    try {
      const result = await hostApiFetch<GenerateReportResponse>('/api/workbench/enterprise-access/reports/generate', {
        method: 'POST',
        body: JSON.stringify({
          templateId: reportDraft.templateId,
          title: reportDraft.title,
          distributionTargets: reportDraft.channel.trim() && reportDraft.target.trim()
            ? [{ channel: reportDraft.channel.trim(), target: reportDraft.target.trim() }]
            : [],
        }),
      });
      setState(normalizeEnterpriseAccessState(result.state));
      await refreshReports();
      toast.success(`已生成报告 ${result.report.title}`);
    } finally {
      setIsGeneratingReport(false);
    }
  };

  return (
    <div className="space-y-6" data-testid="research-enterprise-access-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{t('enterprise.title')}</h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              {t('enterprise.description')}
            </p>
          </div>
          <div className="rounded-2xl bg-sky-50 p-3 text-sky-700 dark:bg-slate-800 dark:text-sky-300">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-2">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('enterprise.cards.session')}</p>
            <div className="mt-4 space-y-3">
              <div className="grid gap-3 md:grid-cols-[1fr_120px]">
                <Input
                  value={state.backendBaseUrl}
                  onChange={(event) => setState((current) => ({ ...current, backendBaseUrl: event.target.value }))}
                  placeholder={t('enterprise.placeholders.backendBaseUrl')}
                />
                <Button
                  type="button"
                  variant="outline"
                  className="rounded-full"
                  onClick={() => void saveBackendBaseUrl()}
                >
                  {t('enterprise.actions.saveConfig')}
                </Button>
              </div>
              <Input
                value={state.organizationName}
                onChange={(event) => setState((current) => ({ ...current, organizationName: event.target.value }))}
                placeholder={t('enterprise.labels.organizationPlaceholder')}
              />
              <Input
                value={state.accountName}
                onChange={(event) => setState((current) => ({ ...current, accountName: event.target.value }))}
                placeholder={t('enterprise.labels.accountPlaceholder')}
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                className="rounded-full"
                onClick={() => void createSession()}
              >
                <LogIn className="mr-2 h-4 w-4" />
                {t('enterprise.actions.login')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => void clearSession()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                {t('enterprise.actions.logout')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!state.loggedIn}
                onClick={() => void refreshToken()}
              >
                <RefreshCcw className="mr-2 h-4 w-4" />
                {t('enterprise.actions.refreshToken')}
              </Button>
            </div>
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {t('enterprise.labels.currentStatus', {
                status: state.loggedIn
                  ? t('enterprise.labels.loggedIn', { account: state.accountName || 'account' })
                  : t('enterprise.labels.loggedOut'),
              })}
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {t('enterprise.labels.backendBaseUrl', { url: state.backendBaseUrl || t('enterprise.fields.unknown') })}
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {t('enterprise.labels.token', {
                token: state.accessToken ? `${state.accessToken.slice(0, 10)}...` : t('enterprise.fields.tokenMissing'),
              })}
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {t('enterprise.labels.expiresAt', {
                time: state.tokenExpiresAt ? new Date(state.tokenExpiresAt).toLocaleString(displayLocale) : t('enterprise.fields.timeMissing'),
              })}
            </p>
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-3">
              <p className="text-sm text-slate-400 dark:text-slate-500">{t('enterprise.cards.backendHealth')}</p>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                size="sm"
                onClick={() => void refreshBackendHealth()}
                data-testid="enterprise-backend-health-refresh"
              >
                {t('enterprise.actions.refreshHealth')}
              </Button>
            </div>
            <div
              className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
              data-testid="enterprise-backend-health-card"
            >
              <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                {backendHealth.reachable ? t('enterprise.fields.reachable') : t('enterprise.fields.unreachable')}
              </p>
              <p className="mt-2 text-sm text-slate-600 dark:text-slate-300">{backendHealth.detail}</p>
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                {t('enterprise.labels.healthCheckedAt', {
                  time: backendHealth.checkedAt
                    ? new Date(backendHealth.checkedAt).toLocaleString(displayLocale)
                    : t('enterprise.fields.timeMissing'),
                })}
              </p>
            </div>
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('enterprise.cards.device')}</p>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <LaptopMinimal className="h-4 w-4" />
                {t('enterprise.labels.deviceId')}
              </div>
              <p className="mt-2 break-all font-mono text-sm text-slate-800 dark:text-slate-200">{deviceId || t('workbench.status.loading')}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                className="rounded-full"
                onClick={() => void updateDeviceRegistration(true)}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                {t('enterprise.actions.registerDevice')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => void updateDeviceRegistration(false)}
              >
                <ShieldOff className="mr-2 h-4 w-4" />
                {t('enterprise.actions.unregisterDevice')}
              </Button>
            </div>
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              {t('enterprise.labels.currentStatus', {
                status: state.deviceRegistered ? t('enterprise.labels.deviceRegistered') : t('enterprise.labels.deviceUnregistered'),
              })}
            </p>
          </article>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <Waypoints className="h-4 w-4 text-slate-500" />
              <p className="text-sm text-slate-400 dark:text-slate-500">{t('enterprise.cards.connectorSkeleton')}</p>
            </div>
            <div className="mt-4 space-y-3">
              {state.connectors.map((connector) => (
                <div
                  key={connector.service}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  {(() => {
                    const preset = getEnterpriseConnectorPreset(connector.service);
                    return (
                      <>
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{connector.label}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{connector.endpoint}</p>
                      <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                        {t('enterprise.labels.connectorStatus', {
                          status: connector.status,
                          transport: connector.transportMode,
                          checkedAt: connector.lastCheckedAt
                            ? t('enterprise.labels.checkedAt', { time: new Date(connector.lastCheckedAt).toLocaleString(displayLocale) })
                            : '',
                        })}
                      </p>
                      {connector.lastError ? (
                        <p className="mt-2 text-xs text-rose-500 dark:text-rose-300">
                          {t('enterprise.labels.lastError', { error: connector.lastError })}
                        </p>
                      ) : null}
                      <p
                        className="mt-2 text-xs text-sky-600 dark:text-sky-300"
                        data-testid={`enterprise-connector-preset-note-${connector.service}`}
                      >
                        {preset.note}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => void toggleConnector(connector.service, connector.status !== 'connected')}
                    >
                      {connector.status === 'connected' ? t('enterprise.actions.disconnect') : t('enterprise.actions.connect')}
                    </Button>
                  </div>
                  <div className="mt-3 grid gap-3 md:grid-cols-[1fr_120px]">
                    <Input
                      value={connector.endpoint}
                      onChange={(event) => setState((current) => ({
                        ...current,
                        connectors: current.connectors.map((item) => (
                          item.service === connector.service
                            ? { ...item, endpoint: event.target.value }
                            : item
                        )),
                      }))}
                      placeholder={t('enterprise.placeholders.connectorEndpoint')}
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, {
                        endpoint: connector.endpoint,
                        requestPath: connector.requestPath,
                        queryParamsJson: connector.queryParamsJson,
                        transportMode: connector.transportMode,
                        authHeaderName: connector.authHeaderName,
                        authToken: connector.authToken,
                        extraHeadersJson: connector.extraHeadersJson,
                      })}
                    >
                      {t('enterprise.actions.saveConfig')}
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => applyConnectorPreset(connector.service)}
                      data-testid={`enterprise-connector-preset-${connector.service}`}
                    >
                      {t('enterprise.actions.applyPreset')}
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => void applyConnectorPresetAndTest(connector.service)}
                    >
                      {t('enterprise.actions.applyAndTest')}
                    </Button>
                    <p className="text-xs text-slate-400 dark:text-slate-500">
                      {preset.title}：{preset.requestPath}
                    </p>
                  </div>
                  {connector.transportMode === 'http' ? (
                    <div className="mt-3 grid gap-3">
                      <div className="grid gap-3 md:grid-cols-2">
                        <Input
                          value={connector.requestPath}
                          onChange={(event) => setState((current) => ({
                            ...current,
                            connectors: current.connectors.map((item) => (
                              item.service === connector.service
                                ? { ...item, requestPath: event.target.value }
                                : item
                            )),
                          }))}
                          placeholder={t('enterprise.placeholders.requestPath')}
                        />
                        <Textarea
                          value={connector.queryParamsJson}
                          onChange={(event) => setState((current) => ({
                            ...current,
                            connectors: current.connectors.map((item) => (
                              item.service === connector.service
                                ? { ...item, queryParamsJson: event.target.value }
                                : item
                            )),
                          }))}
                          placeholder={t('enterprise.placeholders.queryParams')}
                          className="min-h-[96px]"
                        />
                      </div>
                      <div className="grid gap-3 md:grid-cols-2">
                        <Input
                          value={connector.authHeaderName}
                          onChange={(event) => setState((current) => ({
                            ...current,
                            connectors: current.connectors.map((item) => (
                              item.service === connector.service
                                ? { ...item, authHeaderName: event.target.value }
                                : item
                            )),
                          }))}
                          placeholder={t('enterprise.placeholders.authHeader')}
                        />
                        <Input
                          value={connector.authToken ?? ''}
                          onChange={(event) => setState((current) => ({
                            ...current,
                            connectors: current.connectors.map((item) => (
                              item.service === connector.service
                                ? { ...item, authToken: event.target.value }
                                : item
                            )),
                          }))}
                          placeholder={t('enterprise.placeholders.authToken')}
                        />
                      </div>
                      <Textarea
                        value={connector.extraHeadersJson}
                        onChange={(event) => setState((current) => ({
                          ...current,
                          connectors: current.connectors.map((item) => (
                            item.service === connector.service
                              ? { ...item, extraHeadersJson: event.target.value }
                              : item
                          )),
                        }))}
                        placeholder={t('enterprise.placeholders.extraHeaders')}
                        className="min-h-[96px]"
                      />
                      <p className="text-xs text-slate-400 dark:text-slate-500">
                        {t('enterprise.labels.transportHelp')}
                      </p>
                    </div>
                  ) : null}
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={connector.transportMode === 'mock' ? 'default' : 'outline'}
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, {
                        transportMode: 'mock',
                        requestPath: connector.requestPath,
                        queryParamsJson: connector.queryParamsJson,
                        authHeaderName: connector.authHeaderName,
                        authToken: connector.authToken,
                        extraHeadersJson: connector.extraHeadersJson,
                      })}
                    >
                      {t('enterprise.actions.mock')}
                    </Button>
                    <Button
                      type="button"
                      variant={connector.transportMode === 'http' ? 'default' : 'outline'}
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, {
                        transportMode: 'http',
                        requestPath: connector.requestPath,
                        queryParamsJson: connector.queryParamsJson,
                        authHeaderName: connector.authHeaderName,
                        authToken: connector.authToken,
                        extraHeadersJson: connector.extraHeadersJson,
                      })}
                    >
                      {t('enterprise.actions.http')}
                    </Button>
                  </div>
                  <div className="mt-3">
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-full"
                        size="sm"
                        onClick={() => void testConnector(connector.service)}
                      >
                        {t('enterprise.actions.testConnection')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-full"
                        size="sm"
                        disabled={connector.status !== 'connected'}
                        onClick={() => void queryConnector(connector.service)}
                      >
                        {t('enterprise.actions.previewData')}
                      </Button>
                    </div>
                  </div>
                      </>
                    );
                  })()}
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <FileStack className="h-4 w-4 text-slate-500" />
              <p className="text-sm text-slate-400 dark:text-slate-500">{t('enterprise.cards.auditAndPreview')}</p>
            </div>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('enterprise.cards.reportGeneration')}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {t('enterprise.labels.reportContextHint', { context: contextHint || t('enterprise.fields.unknown') })}
                  </p>
                </div>
                <Button
                  type="button"
                  className="rounded-full"
                  size="sm"
                  disabled={!state.loggedIn || !state.deviceRegistered || isGeneratingReport}
                  onClick={() => void generateReport()}
                  data-testid="enterprise-generate-report-button"
                >
                  {t('enterprise.actions.generateReport')}
                </Button>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.template')}</p>
                  <select
                    value={reportDraft.templateId}
                    onChange={(event) => setReportDraft((current) => ({ ...current, templateId: event.target.value }))}
                    className="h-11 w-full rounded-2xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-100"
                  >
                    {templates.map((template) => (
                      <option key={template.id} value={template.id}>
                        {template.name} · v{template.version}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-2">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.reportTitle')}</p>
                  <Input
                    value={reportDraft.title}
                    onChange={(event) => setReportDraft((current) => ({ ...current, title: event.target.value }))}
                    placeholder={t('enterprise.placeholders.reportTitle')}
                  />
                </div>
              </div>
              <div className="mt-3 grid gap-3 md:grid-cols-2">
                <Input
                  value={reportDraft.channel}
                  onChange={(event) => setReportDraft((current) => ({ ...current, channel: event.target.value }))}
                  placeholder={t('enterprise.placeholders.distributionChannel')}
                />
                <Input
                  value={reportDraft.target}
                  onChange={(event) => setReportDraft((current) => ({ ...current, target: event.target.value }))}
                  placeholder={t('enterprise.placeholders.distributionTarget')}
                />
              </div>
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                {t('enterprise.labels.reportPrerequisite')}
              </p>
            </div>
            {testResult ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{testResult.service} 连接测试</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(testResult.checkedAt).toLocaleString(displayLocale)} · {testResult.detail}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                    {testResult.transportMode.toUpperCase()}
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-950/40">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.reachable')}</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">{testResult.reachable ? t('enterprise.fields.yes') : t('enterprise.fields.no')}</p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-950/40">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.authenticated')}</p>
                    <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
                      {testResult.authenticated == null ? t('enterprise.fields.unknown') : testResult.authenticated ? t('enterprise.fields.yes') : t('enterprise.fields.no')}
                    </p>
                  </div>
                  <div className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-950/40">
                    <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.requestUrl')}</p>
                    <p className="mt-2 break-all text-sm font-semibold text-slate-900 dark:text-slate-100">{testResult.requestUrl ?? t('enterprise.fields.mockTransport')}</p>
                  </div>
                </div>
                <div className="mt-3 grid gap-3 sm:grid-cols-3">
                  {testResult.stages.map((stage) => (
                    <div
                      key={stage.key}
                      className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-950/40"
                      data-testid="enterprise-test-stage"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{stage.label}</p>
                        <span className="text-[11px] font-semibold uppercase text-slate-500 dark:text-slate-400">{stage.status}</span>
                      </div>
                      <p className="mt-2 text-sm leading-7 text-slate-700 dark:text-slate-200">{stage.detail}</p>
                    </div>
                  ))}
                </div>
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40">
                  <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('enterprise.fields.suggestions')}</p>
                  <div className="mt-3 space-y-2">
                    {testResult.suggestions.map((suggestion) => (
                      <p
                        key={suggestion}
                        className="text-sm leading-7 text-slate-700 dark:text-slate-200"
                        data-testid="enterprise-test-suggestion"
                      >
                        {suggestion}
                      </p>
                    ))}
                  </div>
                </div>
              </div>
            ) : null}
            {queryResult ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{queryResult.service}</p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {new Date(queryResult.generatedAt).toLocaleString(displayLocale)} · {queryResult.summary}
                    </p>
                  </div>
                  <div className="text-right text-xs text-slate-500 dark:text-slate-400">
                    {state.connectors.find((connector) => connector.service === queryResult.service)?.transportMode === 'http'
                      ? t('enterprise.fields.httpResponse')
                      : t('enterprise.fields.mockResponse')}
                  </div>
                </div>
                <div className="mt-3 rounded-2xl border border-slate-200 bg-slate-50/80 p-3 text-xs text-slate-600 dark:border-slate-700 dark:bg-slate-950/40 dark:text-slate-300">
                  {t('enterprise.labels.querySyncHint')}
                </div>
                {queryHighlights.length ? (
                  <div className="mt-3 grid gap-3 sm:grid-cols-3">
                    {queryHighlights.map((item) => (
                      <div
                        key={`${queryResult.service}-${item.label}`}
                        className="rounded-2xl border border-slate-200 bg-slate-50/80 px-4 py-3 dark:border-slate-700 dark:bg-slate-950/40"
                        data-testid="enterprise-query-highlight"
                      >
                        <p className="text-[11px] uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{item.label}</p>
                        <p className="mt-2 text-sm font-semibold text-slate-900 dark:text-slate-100">{item.value}</p>
                      </div>
                    ))}
                  </div>
                ) : null}
                <pre className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 px-4 py-4 text-xs leading-6 text-slate-100">
                  {JSON.stringify(queryResult.payload, null, 2)}
                </pre>
              </div>
            ) : (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-200 bg-white/60 p-4 text-sm leading-7 text-slate-500 dark:border-slate-700 dark:bg-slate-900/40 dark:text-slate-400">
                {t('enterprise.labels.emptyPreview')}
              </div>
            )}
            <div className="mt-4 space-y-3">
              {reports.length ? (
                <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                  <div data-testid="enterprise-recent-reports">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('enterprise.cards.recentReports')}</p>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="rounded-full"
                      onClick={() => void refreshReports()}
                    >
                      {t('enterprise.actions.refreshReports')}
                    </Button>
                  </div>
                  <div className="mt-3 space-y-3">
                    {reports.slice(0, 3).map((report) => (
                      <div
                        key={report.id}
                        className="rounded-2xl border border-slate-200 bg-slate-50/80 p-4 dark:border-slate-700 dark:bg-slate-950/40"
                      >
                        <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{report.title}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {report.templateId} · {report.status} · {new Date(report.generatedAt).toLocaleString(displayLocale)}
                        </p>
                        <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                          datasets: {(report.contextSnapshot.activeEnterpriseDatasetIds ?? []).length} · materials: {(report.contextSnapshot.activeMaterialIds ?? []).length}
                        </p>
                        {distributionJobs.filter((job) => job.reportId === report.id).slice(0, 2).map((job) => (
                          <p key={job.id} className="mt-2 text-xs text-sky-600 dark:text-sky-300">
                            {job.channel} → {job.target} · {job.status}
                          </p>
                        ))}
                      </div>
                    ))}
                  </div>
                  </div>
                </div>
              ) : null}
              {state.auditEvents.length ? state.auditEvents.slice(0, 8).map((event) => (
                <div
                  key={event.id}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{event.action}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{event.target}</p>
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    {new Date(event.at).toLocaleString(displayLocale)} · {event.detail}
                  </p>
                </div>
              )) : (
                <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {t('enterprise.labels.emptyAudit')}
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
