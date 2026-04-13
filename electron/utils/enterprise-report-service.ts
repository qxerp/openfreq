import type { AppSettings } from './store';
import { invokeEnterpriseTransport } from './enterprise-transport';

export async function queryEnterpriseReportService(settings: AppSettings) {
  return await invokeEnterpriseTransport(settings, 'report-service', { operation: 'query' });
}
