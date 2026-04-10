import { useEffect, useState } from 'react';
import { Building2, FileStack, LaptopMinimal, LogIn, LogOut, RefreshCcw, ShieldCheck, ShieldOff, Waypoints } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { hostApiFetch } from '@/lib/host-api';
import type { EnterpriseAccessState, EnterpriseConnectorMockResult } from '@/types/workbench';
import { toast } from 'sonner';

type RuntimeResponse = {
  enterpriseAccess: EnterpriseAccessState;
  device: {
    deviceId: string;
  };
};

export function ResearchEnterpriseAccessPage() {
  const [state, setState] = useState<EnterpriseAccessState>({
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
  });
  const [deviceId, setDeviceId] = useState('');
  const [mockResult, setMockResult] = useState<EnterpriseConnectorMockResult | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hostApiFetch<RuntimeResponse>('/api/workbench/runtime')
      .then((result) => {
        if (cancelled) return;
        setState(result.enterpriseAccess);
        setDeviceId(result.device.deviceId);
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
    setState(result.state);
    toast.success('已签发企业 token 占位态');
  };

  const clearSession = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/session', {
      method: 'DELETE',
    });
    setState(result.state);
    toast.success('已清除企业 token 占位态');
  };

  const updateDeviceRegistration = async (registered: boolean) => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/device', {
      method: 'POST',
      body: JSON.stringify({ registered }),
    });
    setState(result.state);
    toast.success(registered ? '已注册设备占位状态' : '已撤销设备占位注册');
  };

  const refreshToken = async () => {
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/token/refresh', {
      method: 'POST',
    });
    setState(result.state);
    toast.success('已刷新企业 token 占位态');
  };

  const toggleConnector = async (service: EnterpriseAccessState['connectors'][number]['service'], connect: boolean) => {
    const connector = state.connectors.find((item) => item.service === service);
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/connectors', {
      method: 'POST',
      body: JSON.stringify({
        service,
        connect,
        endpoint: connector?.endpoint,
        transportMode: connector?.transportMode ?? 'mock',
      }),
    });
    setState(result.state);
    toast.success(connect ? '已连接企业代理占位' : '已断开企业代理占位');
  };

  const updateConnectorConfig = async (
    service: EnterpriseAccessState['connectors'][number]['service'],
    patch: Partial<EnterpriseAccessState['connectors'][number]>,
  ) => {
    const connector = state.connectors.find((item) => item.service === service);
    if (!connector) {
      return;
    }
    const result = await hostApiFetch<{ state: EnterpriseAccessState }>('/api/workbench/enterprise-access/connectors', {
      method: 'POST',
      body: JSON.stringify({
        service,
        connect: connector.status === 'connected',
        endpoint: patch.endpoint ?? connector.endpoint,
        transportMode: patch.transportMode ?? connector.transportMode,
      }),
    });
    setState(result.state);
    toast.success('已更新 connector transport 配置');
  };

  const queryConnector = async (service: EnterpriseAccessState['connectors'][number]['service']) => {
    try {
      const result = await hostApiFetch<{ result: EnterpriseConnectorMockResult }>('/api/workbench/enterprise-access/query', {
        method: 'POST',
        body: JSON.stringify({ service }),
      });
      setMockResult(result.result);
      toast.success('已返回企业代理 mock 数据');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : '企业代理 mock 查询失败');
    }
  };

  return (
    <div className="space-y-6" data-testid="research-enterprise-access-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">Enterprise Access</h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              这里只做本地假闭环：记录组织和账号输入，模拟登录/退出，以及基于本机 device ID 的注册状态切换。
            </p>
          </div>
          <div className="rounded-2xl bg-sky-50 p-3 text-sky-700 dark:bg-slate-800 dark:text-sky-300">
            <Building2 className="h-5 w-5" />
          </div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-2">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">企业登录占位</p>
            <div className="mt-4 space-y-3">
              <Input
                value={state.organizationName}
                onChange={(event) => setState((current) => ({ ...current, organizationName: event.target.value }))}
                placeholder="企业域 / Organization"
              />
              <Input
                value={state.accountName}
                onChange={(event) => setState((current) => ({ ...current, accountName: event.target.value }))}
                placeholder="账号 / Account"
              />
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                className="rounded-full"
                onClick={() => void createSession()}
              >
                <LogIn className="mr-2 h-4 w-4" />
                登录
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => void clearSession()}
              >
                <LogOut className="mr-2 h-4 w-4" />
                退出
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!state.loggedIn}
                onClick={() => void refreshToken()}
              >
                <RefreshCcw className="mr-2 h-4 w-4" />
                刷新 Token
              </Button>
            </div>
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              当前状态：{state.loggedIn ? `已登录 ${state.accountName || '未命名账号'}` : '未登录'}
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              Token：{state.accessToken ? `${state.accessToken.slice(0, 10)}...` : '未签发'}
            </p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              过期时间：{state.tokenExpiresAt ? new Date(state.tokenExpiresAt).toLocaleString('zh-CN') : '未设置'}
            </p>
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">设备注册占位</p>
            <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
                <LaptopMinimal className="h-4 w-4" />
                本机 Device ID
              </div>
              <p className="mt-2 break-all font-mono text-sm text-slate-800 dark:text-slate-200">{deviceId || '加载中...'}</p>
            </div>
            <div className="mt-4 flex flex-wrap gap-3">
              <Button
                type="button"
                className="rounded-full"
                onClick={() => void updateDeviceRegistration(true)}
              >
                <ShieldCheck className="mr-2 h-4 w-4" />
                注册设备
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                onClick={() => void updateDeviceRegistration(false)}
              >
                <ShieldOff className="mr-2 h-4 w-4" />
                撤销注册
              </Button>
            </div>
            <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
              当前状态：{state.deviceRegistered ? '设备已标记为注册' : '设备未注册'}
            </p>
          </article>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <Waypoints className="h-4 w-4 text-slate-500" />
              <p className="text-sm text-slate-400 dark:text-slate-500">Enterprise Connector Skeleton</p>
            </div>
            <div className="mt-4 space-y-3">
              {state.connectors.map((connector) => (
                <div
                  key={connector.service}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{connector.label}</p>
                      <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{connector.endpoint}</p>
                      <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                        状态：{connector.status} · 传输：{connector.transportMode}
                        {connector.lastCheckedAt ? ` · 最近检查 ${new Date(connector.lastCheckedAt).toLocaleString('zh-CN')}` : ''}
                      </p>
                    </div>
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => void toggleConnector(connector.service, connector.status !== 'connected')}
                    >
                      {connector.status === 'connected' ? '断开' : '连接'}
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
                      placeholder="Connector endpoint"
                    />
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, {
                        endpoint: connector.endpoint,
                        transportMode: connector.transportMode,
                      })}
                    >
                      保存配置
                    </Button>
                  </div>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant={connector.transportMode === 'mock' ? 'default' : 'outline'}
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, { transportMode: 'mock' })}
                    >
                      Mock
                    </Button>
                    <Button
                      type="button"
                      variant={connector.transportMode === 'http' ? 'default' : 'outline'}
                      className="rounded-full"
                      size="sm"
                      onClick={() => void updateConnectorConfig(connector.service, { transportMode: 'http' })}
                    >
                      HTTP
                    </Button>
                  </div>
                  <div className="mt-3">
                    <Button
                      type="button"
                      variant="outline"
                      className="rounded-full"
                      size="sm"
                      disabled={connector.status !== 'connected'}
                      onClick={() => void queryConnector(connector.service)}
                    >
                      预览返回数据
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-2">
              <FileStack className="h-4 w-4 text-slate-500" />
              <p className="text-sm text-slate-400 dark:text-slate-500">审计事件与返回预览</p>
            </div>
            {mockResult ? (
              <div className="mt-4 rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
                <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{mockResult.service}</p>
                <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                  {new Date(mockResult.generatedAt).toLocaleString('zh-CN')} · {mockResult.summary}
                </p>
                <pre className="mt-3 overflow-x-auto rounded-2xl bg-slate-950 px-4 py-4 text-xs leading-6 text-slate-100">
                  {JSON.stringify(mockResult.payload, null, 2)}
                </pre>
              </div>
            ) : null}
            <div className="mt-4 space-y-3">
              {state.auditEvents.length ? state.auditEvents.slice(0, 8).map((event) => (
                <div
                  key={event.id}
                  className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
                >
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{event.action}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{event.target}</p>
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    {new Date(event.at).toLocaleString('zh-CN')} · {event.detail}
                  </p>
                </div>
              )) : (
                <p className="text-sm leading-7 text-slate-600 dark:text-slate-300">
                  当前还没有企业审计事件。登录、设备注册、Token 刷新和 Connector 切换后会把事件写到这里。
                </p>
              )}
            </div>
          </article>
        </div>
      </section>
    </div>
  );
}
