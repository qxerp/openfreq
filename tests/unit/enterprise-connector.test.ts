import { describe, expect, it } from 'vitest';
import type { AppSettings } from '../../electron/utils/store';
import {
  createEnterpriseAuditEvent,
  queryEnterpriseConnector,
} from '../../electron/utils/enterprise-connector';

function createSettings(): AppSettings {
  return {
    theme: 'system',
    language: 'zh',
    workbenchMode: 'mixed',
    salutation: '主人',
    startMinimized: false,
    launchAtStartup: false,
    telemetryEnabled: true,
    machineId: '',
    hasReportedInstall: false,
    researchAssistantName: '我的小龙虾',
    learningMaterials: [],
    excelCompanion: {
      status: 'idle',
      fileName: null,
      importedAt: null,
      sourceType: null,
      lastAction: null,
      sheets: [],
      preview: null,
      errorMessage: null,
    },
    researchContext: {
      activeExcelContext: null,
      activeMaterialIds: [],
      lastHandoffAt: null,
    },
    enterpriseAccess: {
      organizationName: 'Org A',
      accountName: 'alice',
      loggedIn: true,
      loggedInAt: '2026-04-10T00:00:00.000Z',
      deviceRegistered: true,
      deviceRegisteredAt: '2026-04-10T00:00:00.000Z',
      accessToken: 'ent-123',
      tokenIssuedAt: '2026-04-10T00:00:00.000Z',
      tokenExpiresAt: '2026-04-10T08:00:00.000Z',
      connectors: [],
      auditEvents: [],
    },
    gatewayAutoStart: true,
    gatewayPort: 18789,
    gatewayToken: 'gw',
    excelAddinBridgeToken: 'bridge',
    excelAddinPairingCode: 'PAIR-1234',
    proxyEnabled: false,
    proxyServer: '',
    proxyHttpServer: '',
    proxyHttpsServer: '',
    proxyAllServer: '',
    proxyBypassRules: '',
    updateChannel: 'stable',
    autoCheckUpdate: true,
    autoDownloadUpdate: false,
    skippedVersions: [],
    sidebarCollapsed: false,
    devModeUnlocked: false,
    selectedBundles: [],
    enabledSkills: [],
    disabledSkills: [],
  };
}

describe('enterprise connector utils', () => {
  it('creates enterprise audit events with actor metadata', () => {
    const settings = createSettings();
    const event = createEnterpriseAuditEvent(settings, 'login', 'Org A', 'Issued placeholder token');

    expect(event).toMatchObject({
      action: 'login',
      target: 'Org A',
      actor: 'alice',
      detail: 'Issued placeholder token',
    });
    expect(event.id).toMatch(/^audit-/);
  });

  it('builds service-specific mock payloads through the connector facade', async () => {
    const settings = createSettings();

    await expect(queryEnterpriseConnector(settings, 'data-gateway')).resolves.toMatchObject({
      service: 'data-gateway',
      payload: {
        organizationName: 'Org A',
        datasets: expect.arrayContaining([
          expect.objectContaining({ id: 'futures-cu' }),
        ]),
      },
    });

    await expect(queryEnterpriseConnector(settings, 'template-center')).resolves.toMatchObject({
      service: 'template-center',
      payload: {
        templates: expect.arrayContaining([
          expect.objectContaining({ id: 'tpl-daily-brief' }),
        ]),
      },
    });

    await expect(queryEnterpriseConnector(settings, 'report-service')).resolves.toMatchObject({
      service: 'report-service',
      payload: {
        reports: expect.arrayContaining([
          expect.objectContaining({ id: 'rpt-240410-01' }),
        ]),
      },
    });
  });
});
