import { describe, expect, it } from 'vitest';
import type { AppSettings } from '../../electron/utils/store';
import { invokeMockEnterpriseTransport } from '../../electron/utils/enterprise-mock-transport';
import { invokeEnterpriseTransport } from '../../electron/utils/enterprise-transport';
import { createServer } from 'node:http';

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
          requestPath: '',
          queryParamsJson: '',
          authHeaderName: 'Authorization',
          authToken: null,
          extraHeadersJson: '',
          lastCheckedAt: null,
          lastError: null,
        },
        {
          service: 'template-center',
          label: 'Template Center',
          transportMode: 'mock',
          status: 'idle',
          endpoint: 'https://enterprise.local/template-center',
          requestPath: '',
          queryParamsJson: '',
          authHeaderName: 'Authorization',
          authToken: null,
          extraHeadersJson: '',
          lastCheckedAt: null,
          lastError: null,
        },
        {
          service: 'report-service',
          label: 'Report Service',
          transportMode: 'mock',
          status: 'idle',
          endpoint: 'https://enterprise.local/report-service',
          requestPath: '',
          queryParamsJson: '',
          authHeaderName: 'Authorization',
          authToken: null,
          extraHeadersJson: '',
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

  it('routes through adapter for both mock and http transport', async () => {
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

    const requests: Array<{ url: string | undefined; headers: Record<string, string | string[] | undefined>; body: string }> = [];
    const server = createServer((req, res) => {
      const chunks: Buffer[] = [];
      req.on('data', (chunk) => chunks.push(Buffer.from(chunk)));
      req.on('end', () => {
        requests.push({
          url: req.url,
          headers: req.headers,
          body: Buffer.concat(chunks).toString('utf8'),
        });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({
          payload: {
            datasets: [{ id: 'http-cu', name: 'Copper HTTP Feed' }],
            organizationName: 'Org A',
          },
        }));
      });
    });

    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', () => resolve()));
    const address = server.address();
    if (!address || typeof address === 'string') {
      throw new Error('Failed to bind enterprise HTTP test server');
    }

    try {
      settings.enterpriseAccess.connectors = settings.enterpriseAccess.connectors.map((connector) => (
        connector.service === 'data-gateway'
          ? {
              ...connector,
              transportMode: 'http',
              endpoint: `http://127.0.0.1:${address.port}/enterprise`,
              requestPath: '/gateway/query',
              queryParamsJson: '{"tenant":"metal","workspace":"macro"}',
              authHeaderName: 'X-API-Key',
              authToken: 'static-token-456',
              extraHeadersJson: '{"X-Workspace":"macro-desk"}',
            }
          : connector
      ));

      await expect(
        invokeEnterpriseTransport(settings, 'data-gateway', { operation: 'query' }),
      ).resolves.toMatchObject({
        service: 'data-gateway',
        payload: {
          datasets: [{ id: 'http-cu', name: 'Copper HTTP Feed' }],
          organizationName: 'Org A',
        },
      });

      expect(requests).toHaveLength(1);
      expect(requests[0]?.headers.authorization).toBe('Bearer ent-123');
      expect(requests[0]?.headers['x-api-key']).toBe('static-token-456');
      expect(requests[0]?.headers['x-enterprise-org']).toBe('Org A');
      expect(requests[0]?.headers['x-workspace']).toBe('macro-desk');
      expect(requests[0]?.url).toBe('/gateway/query?tenant=metal&workspace=macro');
      expect(JSON.parse(requests[0]?.body ?? '{}')).toMatchObject({
        service: 'data-gateway',
        operation: 'query',
        organizationName: 'Org A',
        accountName: 'alice',
        deviceRegistered: true,
      });
    } finally {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => {
          if (error) {
            reject(error);
            return;
          }
          resolve();
        });
      });
    }
  });
});
