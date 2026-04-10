import { describe, expect, it } from 'vitest';
import type { AppSettings } from '../../electron/utils/store';
import { invokeMockEnterpriseTransport } from '../../electron/utils/enterprise-mock-transport';
import { invokeEnterpriseTransport } from '../../electron/utils/enterprise-transport';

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
      connectors: [
        {
          service: 'data-gateway',
          label: 'Data Gateway',
          transportMode: 'mock',
          status: 'connected',
          endpoint: 'https://enterprise.local/data-gateway',
          lastCheckedAt: null,
          lastError: null,
        },
        {
          service: 'template-center',
          label: 'Template Center',
          transportMode: 'mock',
          status: 'idle',
          endpoint: 'https://enterprise.local/template-center',
          lastCheckedAt: null,
          lastError: null,
        },
        {
          service: 'report-service',
          label: 'Report Service',
          transportMode: 'mock',
          status: 'idle',
          endpoint: 'https://enterprise.local/report-service',
          lastCheckedAt: null,
          lastError: null,
        },
      ],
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

describe('enterprise mock transport', () => {
  it('returns service-scoped query payloads', async () => {
    const settings = createSettings();

    await expect(
      invokeMockEnterpriseTransport(settings, 'data-gateway', { operation: 'query' }),
    ).resolves.toMatchObject({
      service: 'data-gateway',
      payload: {
        organizationName: 'Org A',
      },
    });

    await expect(
      invokeMockEnterpriseTransport(settings, 'template-center', { operation: 'query' }),
    ).resolves.toMatchObject({
      service: 'template-center',
      payload: {
        organizationName: 'Org A',
      },
    });

    await expect(
      invokeMockEnterpriseTransport(settings, 'report-service', { operation: 'query' }),
    ).resolves.toMatchObject({
      service: 'report-service',
      payload: {
        organizationName: 'Org A',
      },
    });
  });

  it('routes through adapter and rejects unimplemented http transport', async () => {
    const settings = createSettings();

    await expect(
      invokeEnterpriseTransport(settings, 'data-gateway', { operation: 'query' }),
    ).resolves.toMatchObject({
      service: 'data-gateway',
    });

    settings.enterpriseAccess.connectors = settings.enterpriseAccess.connectors.map((connector) => (
      connector.service === 'data-gateway'
        ? { ...connector, transportMode: 'http' }
        : connector
    ));

    await expect(
      invokeEnterpriseTransport(settings, 'data-gateway', { operation: 'query' }),
    ).rejects.toThrow('HTTP enterprise transport is not configured yet for data-gateway');
  });
});
