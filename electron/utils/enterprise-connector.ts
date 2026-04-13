import type { AppSettings } from './store';
import { queryEnterpriseDataGateway } from './enterprise-data-gateway';
import { queryEnterpriseReportService } from './enterprise-report-service';
import { queryEnterpriseTemplateCenter } from './enterprise-template-center';

export type EnterpriseConnectorService = AppSettings['enterpriseAccess']['connectors'][number]['service'];
export type EnterpriseAuditAction = AppSettings['enterpriseAccess']['auditEvents'][number]['action'];
export type EnterpriseAuditEvent = AppSettings['enterpriseAccess']['auditEvents'][number];

export function createEnterpriseAuditEvent(
  settings: AppSettings,
  action: EnterpriseAuditAction,
  target: string,
  detail: string,
): EnterpriseAuditEvent {
  return {
    id: `audit-${Date.now()}`,
    action,
    target,
    actor: settings.enterpriseAccess.accountName || 'local-user',
    at: new Date().toISOString(),
    detail,
  };
}

export async function queryEnterpriseConnector(
  settings: AppSettings,
  service: EnterpriseConnectorService,
) {
  if (service === 'data-gateway') {
    return await queryEnterpriseDataGateway(settings);
  }

  if (service === 'template-center') {
    return await queryEnterpriseTemplateCenter(settings);
  }

  return await queryEnterpriseReportService(settings);
}
