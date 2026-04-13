import type { AppSettings } from './store';
import { invokeEnterpriseTransport } from './enterprise-transport';

export async function queryEnterpriseTemplateCenter(settings: AppSettings) {
  return await invokeEnterpriseTransport(settings, 'template-center', { operation: 'query' });
}
