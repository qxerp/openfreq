import { proxyAwareFetch } from './proxy-fetch';
import type { AppSettings } from './store';

export const DEFAULT_RESEARCH_SERVER_BASE_URL = 'http://127.0.0.1:8787';

type ResearchServerConnector = {
  service: AppSettings['enterpriseAccess']['connectors'][number]['service'];
  label: string;
  status: AppSettings['enterpriseAccess']['connectors'][number]['status'];
  endpoint: string;
  lastCheckedAt: string | null;
  lastError: string | null;
};

type ResearchServerAuditEvent = {
  id: string;
  action: AppSettings['enterpriseAccess']['auditEvents'][number]['action'];
  target: string;
  actor: string;
  at: string;
  detail: string;
};

export interface ResearchServerRuntimeSnapshot {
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
  connectors: ResearchServerConnector[];
  auditEvents: ResearchServerAuditEvent[];
}

export interface ResearchServerHealth {
  status: string;
  service: string;
  time: string;
}

export function normalizeResearchServerBaseUrl(value?: string | null): string {
  const candidate = value?.trim();
  if (!candidate) {
    return DEFAULT_RESEARCH_SERVER_BASE_URL;
  }
  return candidate.endsWith('/') ? candidate.slice(0, -1) : candidate;
}

function mergeConnectorState(
  localConnectors: AppSettings['enterpriseAccess']['connectors'],
  remoteConnectors: ResearchServerRuntimeSnapshot['connectors'],
): AppSettings['enterpriseAccess']['connectors'] {
  return localConnectors.map((connector) => {
    const remote = remoteConnectors.find((item) => item.service === connector.service);
    if (!remote) {
      return connector;
    }

    return {
      ...connector,
      label: remote.label || connector.label,
      endpoint: remote.endpoint || connector.endpoint,
      status: remote.status,
      lastCheckedAt: remote.lastCheckedAt,
      lastError: remote.lastError,
    };
  });
}

export function applyResearchServerRuntimeToEnterpriseAccess(
  settings: AppSettings,
  snapshot: ResearchServerRuntimeSnapshot,
): AppSettings['enterpriseAccess'] {
  return {
    ...settings.enterpriseAccess,
    backendBaseUrl: normalizeResearchServerBaseUrl(settings.enterpriseAccess.backendBaseUrl),
    organizationName: snapshot.session?.organizationName || settings.enterpriseAccess.organizationName,
    accountName: snapshot.session?.accountName || settings.enterpriseAccess.accountName,
    loggedIn: Boolean(snapshot.session),
    loggedInAt: snapshot.session?.issuedAt || null,
    deviceRegistered: snapshot.device.registered,
    deviceRegisteredAt: snapshot.device.registeredAt,
    accessToken: snapshot.session?.accessToken || null,
    tokenIssuedAt: snapshot.session?.issuedAt || null,
    tokenExpiresAt: snapshot.session?.expiresAt || null,
    connectors: mergeConnectorState(settings.enterpriseAccess.connectors, snapshot.connectors),
    auditEvents: snapshot.auditEvents.slice(0, 20),
  };
}

export async function requestResearchServer<T>(
  settings: AppSettings,
  pathname: string,
  init?: RequestInit,
): Promise<T> {
  const baseUrl = normalizeResearchServerBaseUrl(settings.enterpriseAccess.backendBaseUrl);
  const response = await proxyAwareFetch(`${baseUrl}${pathname}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });

  const payload = await response.json() as {
    success?: boolean;
    data?: T;
    error?: string;
  };

  if (!response.ok || payload.success === false) {
    throw new Error(payload.error || `${response.status} ${response.statusText}`);
  }

  return payload.data as T;
}

export async function checkResearchServerHealth(
  settings: AppSettings,
): Promise<ResearchServerHealth> {
  const baseUrl = normalizeResearchServerBaseUrl(settings.enterpriseAccess.backendBaseUrl);
  const response = await proxyAwareFetch(`${baseUrl}/health`);
  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return await response.json() as ResearchServerHealth;
}
