import type { AppSettings } from './store';
import type { EnterpriseConnectorService } from './enterprise-connector';

export interface EnterpriseTransportRequest {
  operation: 'query';
}

export interface EnterpriseTransportResponse {
  service: EnterpriseConnectorService;
  generatedAt: string;
  summary: string;
  payload: Record<string, unknown>;
}

export async function invokeMockEnterpriseTransport(
  settings: AppSettings,
  service: EnterpriseConnectorService,
  request: EnterpriseTransportRequest,
): Promise<EnterpriseTransportResponse> {
  const generatedAt = new Date().toISOString();
  const organizationName = settings.enterpriseAccess.organizationName || 'Demo Org';

  if (request.operation !== 'query') {
    throw new Error(`Unsupported mock enterprise operation: ${request.operation}`);
  }

  if (service === 'data-gateway') {
    return {
      service,
      generatedAt,
      summary: 'Mock market dataset manifest for enterprise data gateway.',
      payload: {
        datasets: [
          { id: 'futures-cu', name: 'Copper Futures Daily', rows: 2450, freshness: 'T+0' },
          { id: 'steel-inventory', name: 'Steel Inventory Weekly', rows: 312, freshness: 'Weekly' },
        ],
        organizationName,
      },
    };
  }

  if (service === 'template-center') {
    return {
      service,
      generatedAt,
      summary: 'Mock template registry snapshot for report and analysis templates.',
      payload: {
        templates: [
          { id: 'tpl-daily-brief', name: 'Daily Market Brief', scope: 'team', version: 3 },
          { id: 'tpl-inventory-watch', name: 'Inventory Watch', scope: 'personal', version: 1 },
        ],
        organizationName,
      },
    };
  }

  return {
    service,
    generatedAt,
    summary: 'Mock report service queue state for generated reports.',
    payload: {
      reports: [
        { id: 'rpt-240410-01', title: 'Copper Daily', status: 'ready' },
        { id: 'rpt-240410-02', title: 'Steel Weekly', status: 'draft' },
      ],
      organizationName,
    },
  };
}
