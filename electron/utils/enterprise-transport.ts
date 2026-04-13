import type { AppSettings } from './store';
import { invokeMockEnterpriseTransport, type EnterpriseTransportRequest } from './enterprise-mock-transport';
import type { EnterpriseConnectorService } from './enterprise-connector';
import { proxyAwareFetch } from './proxy-fetch';

type EnterpriseHttpPayload = {
  service: EnterpriseConnectorService;
  operation: EnterpriseTransportRequest['operation'];
  organizationName: string;
  accountName: string;
  deviceRegistered: boolean;
};

function buildHttpHeaders(settings: AppSettings): Record<string, string> {
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };

  if (settings.enterpriseAccess.accessToken) {
    headers.Authorization = `Bearer ${settings.enterpriseAccess.accessToken}`;
  }
  if (settings.enterpriseAccess.organizationName) {
    headers['X-Enterprise-Org'] = settings.enterpriseAccess.organizationName;
  }
  if (settings.enterpriseAccess.accountName) {
    headers['X-Enterprise-Account'] = settings.enterpriseAccess.accountName;
  }

  return headers;
}

function parseStringRecord(rawValue: string, errorPrefix: string): Record<string, string> {
  const trimmed = rawValue.trim();
  if (!trimmed) {
    return {};
  }

  let parsedValue: unknown;
  try {
    parsedValue = JSON.parse(trimmed);
  } catch {
    throw new Error(`${errorPrefix} JSON is invalid`);
  }

  if (!parsedValue || typeof parsedValue !== 'object' || Array.isArray(parsedValue)) {
    throw new Error(`${errorPrefix} JSON must be an object`);
  }

  return Object.entries(parsedValue).reduce<Record<string, string>>((accumulator, [key, value]) => {
    if (typeof value === 'string' && key.trim()) {
      accumulator[key.trim()] = value;
    }
    return accumulator;
  }, {});
}

function parseExtraHeaders(extraHeadersJson: string): Record<string, string> {
  return parseStringRecord(extraHeadersJson, 'Enterprise connector extra headers');
}

function parseQueryParams(queryParamsJson: string): Record<string, string> {
  return parseStringRecord(queryParamsJson, 'Enterprise connector query params');
}

function buildConnectorHttpHeaders(
  settings: AppSettings,
  service: EnterpriseConnectorService,
): Record<string, string> {
  const connector = settings.enterpriseAccess.connectors.find((item) => item.service === service);
  const headers = buildHttpHeaders(settings);

  if (connector?.authToken) {
    const authHeaderName = connector.authHeaderName.trim() || 'Authorization';
    headers[authHeaderName] = authHeaderName.toLowerCase() === 'authorization'
      ? `Bearer ${connector.authToken}`
      : connector.authToken;
  }

  return {
    ...headers,
    ...parseExtraHeaders(connector?.extraHeadersJson ?? ''),
  };
}

export function resolveEnterpriseConnectorRequestUrl(
  connector: NonNullable<AppSettings['enterpriseAccess']['connectors'][number]>,
): string {
  const endpoint = connector.endpoint.trim();
  if (!endpoint) {
    throw new Error(`HTTP enterprise transport endpoint is missing for ${connector.service}`);
  }

  let targetUrl: URL;
  try {
    targetUrl = new URL(endpoint);
  } catch {
    throw new Error(`Enterprise HTTP transport endpoint is invalid for ${connector.service}`);
  }

  const requestPath = connector.requestPath.trim();
  if (requestPath) {
    targetUrl.pathname = requestPath.startsWith('/') ? requestPath : `/${requestPath}`;
  }

  Object.entries(parseQueryParams(connector.queryParamsJson)).forEach(([key, value]) => {
    targetUrl.searchParams.set(key, value);
  });

  return targetUrl.toString();
}

async function invokeHttpEnterpriseTransport(
  settings: AppSettings,
  service: EnterpriseConnectorService,
  request: EnterpriseTransportRequest,
) {
  const connector = settings.enterpriseAccess.connectors.find((item) => item.service === service);
  if (!connector) {
    throw new Error(`HTTP enterprise transport endpoint is missing for ${service}`);
  }
  const endpoint = resolveEnterpriseConnectorRequestUrl(connector);

  const payload: EnterpriseHttpPayload = {
    service,
    operation: request.operation,
    organizationName: settings.enterpriseAccess.organizationName || 'Demo Org',
    accountName: settings.enterpriseAccess.accountName || 'local-user',
    deviceRegistered: settings.enterpriseAccess.deviceRegistered,
  };

  const response = await proxyAwareFetch(endpoint, {
    method: 'POST',
    headers: buildConnectorHttpHeaders(settings, service),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    throw new Error(`Enterprise HTTP transport failed for ${service}: ${response.status} ${response.statusText}`);
  }

  const json = await response.json() as Record<string, unknown>;
  if (
    typeof json.service === 'string'
    && typeof json.generatedAt === 'string'
    && typeof json.summary === 'string'
    && json.payload
    && typeof json.payload === 'object'
  ) {
    return json;
  }

  return {
    service,
    generatedAt: new Date().toISOString(),
    summary: `HTTP enterprise response received from ${service}.`,
    payload: (
      json.payload && typeof json.payload === 'object'
        ? json.payload as Record<string, unknown>
        : json
    ),
  };
}

export async function invokeEnterpriseTransport(
  settings: AppSettings,
  service: EnterpriseConnectorService,
  request: EnterpriseTransportRequest,
) {
  const connector = settings.enterpriseAccess.connectors.find((item) => item.service === service);
  const transportMode = connector?.transportMode ?? 'mock';

  if (transportMode === 'mock') {
    return await invokeMockEnterpriseTransport(settings, service, request);
  }

  return await invokeHttpEnterpriseTransport(settings, service, request);
}
