import { describe, expect, it } from 'vitest';
import { buildEnterpriseQueryHighlights, getEnterpriseConnectorPreset } from '@/pages/ResearchWorkbench/EnterpriseAccessPage';
import type { EnterpriseConnectorMockResult } from '@/types/workbench';

describe('buildEnterpriseQueryHighlights', () => {
  it('summarizes data gateway payloads', () => {
    const result: EnterpriseConnectorMockResult = {
      service: 'data-gateway',
      generatedAt: '2026-04-12T00:00:00.000Z',
      summary: 'Mock market dataset manifest for enterprise data gateway.',
      payload: {
        datasets: [
          { id: 'futures-cu', name: 'Copper Futures Daily', rows: 2450, freshness: 'T+0' },
          { id: 'steel-inventory', name: 'Steel Inventory Weekly', rows: 312, freshness: 'Weekly' },
        ],
        organizationName: 'Org A',
      },
    };

    expect(buildEnterpriseQueryHighlights(result)).toEqual([
      { label: '数据集数量', value: '2' },
      { label: '更新节奏', value: 'T+0 / Weekly' },
      { label: '组织', value: 'Org A' },
    ]);
  });

  it('summarizes template center payloads', () => {
    const result: EnterpriseConnectorMockResult = {
      service: 'template-center',
      generatedAt: '2026-04-12T00:00:00.000Z',
      summary: 'Mock template registry snapshot for report and analysis templates.',
      payload: {
        templates: [
          { id: 'tpl-daily-brief', name: 'Daily Market Brief', scope: 'team', version: 3 },
          { id: 'tpl-inventory-watch', name: 'Inventory Watch', scope: 'personal', version: 1 },
        ],
      },
    };

    expect(buildEnterpriseQueryHighlights(result)).toEqual([
      { label: '模板数量', value: '2' },
      { label: '适用范围', value: 'team / personal' },
      { label: '最高版本', value: 'v3' },
    ]);
  });

  it('summarizes report service payloads', () => {
    const result: EnterpriseConnectorMockResult = {
      service: 'report-service',
      generatedAt: '2026-04-12T00:00:00.000Z',
      summary: 'Mock report service queue state for generated reports.',
      payload: {
        reports: [
          { id: 'rpt-240410-01', title: 'Copper Daily', status: 'ready' },
          { id: 'rpt-240410-02', title: 'Steel Weekly', status: 'draft' },
          { id: 'rpt-240410-03', title: 'Macro Brief', status: 'ready' },
        ],
      },
    };

    expect(buildEnterpriseQueryHighlights(result)).toEqual([
      { label: '报告数量', value: '3' },
      { label: 'Ready', value: '2' },
      { label: 'Draft', value: '1' },
    ]);
  });
});

describe('getEnterpriseConnectorPreset', () => {
  it('returns a data gateway preset with tenant and workspace defaults', () => {
    expect(getEnterpriseConnectorPreset('data-gateway')).toEqual({
      title: 'Data Gateway 模板',
      requestPath: '/gateway/query',
      queryParamsJson: '{\n  "tenant": "metal",\n  "workspace": "macro"\n}',
      authHeaderName: 'X-API-Key',
      extraHeadersJson: '{\n  "X-Workspace": "macro-desk"\n}',
      note: '适合先验证 tenant/workspace 型数据网关。',
    });
  });

  it('returns a template center preset with team-scoped defaults', () => {
    expect(getEnterpriseConnectorPreset('template-center')).toEqual({
      title: 'Template Center 模板',
      requestPath: '/templates/query',
      queryParamsJson: '{\n  "scope": "team",\n  "channel": "research"\n}',
      authHeaderName: 'X-Template-Key',
      extraHeadersJson: '{\n  "X-Template-Scope": "team"\n}',
      note: '适合模板中心或提示词服务的 team 级接入。',
    });
  });

  it('returns a report service preset with report delivery defaults', () => {
    expect(getEnterpriseConnectorPreset('report-service')).toEqual({
      title: 'Report Service 模板',
      requestPath: '/reports/query',
      queryParamsJson: '{\n  "queue": "daily",\n  "format": "summary"\n}',
      authHeaderName: 'X-Report-Key',
      extraHeadersJson: '{\n  "X-Report-Scope": "desk"\n}',
      note: '适合报告队列、分发中心或日报服务的 HTTP 接入。',
    });
  });
});
