import type { AppSettings } from './store';
import { invokeEnterpriseTransport } from './enterprise-transport';

export async function queryEnterpriseDataGateway(settings: AppSettings) {
  return await invokeEnterpriseTransport(settings, 'data-gateway', { operation: 'query' });
}
