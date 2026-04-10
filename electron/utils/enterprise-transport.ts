import type { AppSettings } from './store';
import { invokeMockEnterpriseTransport, type EnterpriseTransportRequest } from './enterprise-mock-transport';
import type { EnterpriseConnectorService } from './enterprise-connector';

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

  throw new Error(`HTTP enterprise transport is not configured yet for ${service}`);
}
