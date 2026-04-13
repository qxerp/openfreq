import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IncomingMessage, ServerResponse } from 'http';

const getAllSettingsMock = vi.fn();
const setSettingMock = vi.fn();
const parseJsonBodyMock = vi.fn();
const sendJsonMock = vi.fn();
const loadOrCreateDeviceIdentityMock = vi.fn();
const getPortMock = vi.fn();
const queryEnterpriseConnectorMock = vi.fn();

vi.mock('@electron/utils/store', () => ({
  getAllSettings: (...args: unknown[]) => getAllSettingsMock(...args),
  setSetting: (...args: unknown[]) => setSettingMock(...args),
}));

vi.mock('@electron/api/route-utils', () => ({
  parseJsonBody: (...args: unknown[]) => parseJsonBodyMock(...args),
  sendJson: (...args: unknown[]) => sendJsonMock(...args),
}));

vi.mock('@electron/utils/device-identity', () => ({
  loadOrCreateDeviceIdentity: (...args: unknown[]) => loadOrCreateDeviceIdentityMock(...args),
}));

vi.mock('@electron/utils/config', () => ({
  getPort: (...args: unknown[]) => getPortMock(...args),
}));

vi.mock('@electron/utils/enterprise-connector', async () => {
  const actual = await vi.importActual<typeof import('@electron/utils/enterprise-connector')>('@electron/utils/enterprise-connector');
  return {
    ...actual,
    queryEnterpriseConnector: (...args: unknown[]) => queryEnterpriseConnectorMock(...args),
  };
});

vi.mock('electron', () => ({
  app: {
    getPath: vi.fn(() => '/tmp/clawx-user-data'),
  },
}));

describe('handleWorkbenchRoutes', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    getPortMock.mockReturnValue(13210);
    loadOrCreateDeviceIdentityMock.mockResolvedValue({
      deviceId: 'device-123',
    });
    queryEnterpriseConnectorMock.mockResolvedValue({
      service: 'data-gateway',
      generatedAt: '2026-04-12T00:00:00.000Z',
      summary: 'Mock market dataset manifest ready.',
      payload: {
        instruments: ['CU', 'AL'],
      },
    });
    getAllSettingsMock.mockResolvedValue({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'quotes.csv',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'csv',
        lastAction: 'handoff-chat',
        selectedSheetName: 'Sheet1',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [],
        previews: [
          {
            sheetName: 'Sheet1',
            totalRows: 3,
            totalColumns: 3,
            columns: ['Symbol', 'Price', 'Volume'],
            rows: [['CU', 71230, 120]],
            truncated: false,
          },
        ],
        preview: {
          sheetName: 'Sheet1',
          totalRows: 3,
          totalColumns: 3,
          columns: ['Symbol', 'Price', 'Volume'],
          rows: [['CU', 71230, 120]],
          truncated: false,
        },
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: {
          source: 'excel-addin',
          fileName: null,
          workbookName: 'Live Workbook',
          sheetName: 'Copper',
          importedAt: '2026-04-10T00:00:00.000Z',
          sourceType: 'live-workbook',
          totalRows: 12,
          totalColumns: 4,
          columns: ['Date', 'Open', 'Close', 'Volume'],
          previewRows: [['2026-04-10', 1, 2, 3]],
          selection: {
            kind: 'range',
            name: 'Copper',
            address: 'Copper!A1:D13',
            rowCount: 13,
            columnCount: 4,
            seriesCount: null,
          },
        },
        activeMaterialIds: ['mat-1'],
        lastHandoffAt: '2026-04-10T00:01:00.000Z',
      },
      learningMaterials: [
        {
          id: 'mat-1',
          name: 'notes.md',
          size: 100,
          localPath: '/tmp/notes.md',
          addedAt: '2026-04-10T00:00:00.000Z',
        },
        {
          id: 'mat-2',
          name: 'other.md',
          size: 80,
          localPath: '/tmp/other.md',
          addedAt: '2026-04-10T00:00:00.000Z',
        },
      ],
      enterpriseAccess: {
        organizationName: '',
        accountName: '',
        loggedIn: false,
        loggedInAt: null,
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: null,
        tokenIssuedAt: null,
        tokenExpiresAt: null,
        connectors: [
          {
            service: 'data-gateway',
            label: 'Data Gateway',
            transportMode: 'mock',
            status: 'idle',
            endpoint: 'https://enterprise.local/data-gateway',
            lastCheckedAt: null,
            lastError: null,
          },
        ],
        auditEvents: [],
      },
    });
  });

  it('returns runtime payload including desktop bridge and active materials', async () => {
    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');

    const handled = await handleWorkbenchRoutes(
      { method: 'GET' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/runtime'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(handled).toBe(true);
    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      200,
      expect.objectContaining({
        desktopBridge: {
          hostApiBaseUrl: 'http://127.0.0.1:13210',
          excelAddinBridgeToken: 'bridge-token-123',
          pairingCode: 'PAIR-1234',
        },
        researchContext: expect.objectContaining({
          activeMaterials: [
            expect.objectContaining({ id: 'mat-1', name: 'notes.md' }),
          ],
          activeExcelContext: expect.objectContaining({
            source: 'excel-addin',
            workbookName: 'Live Workbook',
          }),
        }),
        device: {
          deviceId: 'device-123',
        },
      }),
    );
  });

  it('persists active excel context through the context route', async () => {
    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      activeExcelContext: {
        source: 'excel-addin',
        fileName: null,
        workbookName: 'Workbook',
        sheetName: 'Sheet1',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'live-workbook',
        totalRows: 10,
        totalColumns: 2,
        columns: ['A', 'B'],
        previewRows: [['x', 'y']],
        selection: {
          kind: 'table',
          name: 'Prices',
          address: 'Sheet1!A1:B11',
          rowCount: 11,
          columnCount: 2,
          seriesCount: null,
        },
      },
      activeMaterialIds: ['mat-1', 'mat-2'],
      lastHandoffAt: '2026-04-10T00:02:00.000Z',
    });

    await handleWorkbenchRoutes(
      { method: 'PUT' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/context'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(setSettingMock).toHaveBeenCalledWith(
      'researchContext',
      expect.objectContaining({
        activeMaterialIds: ['mat-1', 'mat-2'],
        lastHandoffAt: '2026-04-10T00:02:00.000Z',
        activeExcelContext: expect.objectContaining({
          source: 'excel-addin',
          workbookName: 'Workbook',
        }),
      }),
    );
  });

  it('returns desktop bridge config when pairing code matches', async () => {
    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      pairingCode: 'pair-1234',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/excel-addin/pair'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      200,
      {
        success: true,
        desktopBridge: {
          hostApiBaseUrl: 'http://127.0.0.1:13210',
          excelAddinBridgeToken: 'bridge-token-123',
        },
      },
    );
  });

  it('creates a placeholder enterprise session with audit event', async () => {
    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      organizationName: 'Org A',
      accountName: 'alice',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/session'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(setSettingMock).toHaveBeenCalledWith(
      'enterpriseAccess',
      expect.objectContaining({
        organizationName: 'Org A',
        accountName: 'alice',
        loggedIn: true,
        accessToken: expect.stringMatching(/^ent-/),
        auditEvents: [
          expect.objectContaining({
            action: 'login',
            target: 'Org A',
          }),
        ],
      }),
    );
  });

  it('connects an enterprise connector and records audit trail', async () => {
    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      service: 'data-gateway',
      connect: true,
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/connectors'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(setSettingMock).toHaveBeenCalledWith(
      'enterpriseAccess',
      expect.objectContaining({
        connectors: [
          expect.objectContaining({
            service: 'data-gateway',
            status: 'connected',
          }),
        ],
        auditEvents: [
          expect.objectContaining({
            action: 'connector-connect',
            target: 'data-gateway',
          }),
        ],
      }),
    );
  });

  it('returns mock enterprise connector payload when connector is connected', async () => {
    getAllSettingsMock.mockResolvedValueOnce({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'quotes.csv',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'csv',
        lastAction: 'handoff-chat',
        selectedSheetName: 'Sheet1',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [],
        previews: [
          {
            sheetName: 'Sheet1',
            totalRows: 3,
            totalColumns: 3,
            columns: ['Symbol', 'Price', 'Volume'],
            rows: [['CU', 71230, 120]],
            truncated: false,
          },
        ],
        preview: {
          sheetName: 'Sheet1',
          totalRows: 3,
          totalColumns: 3,
          columns: ['Symbol', 'Price', 'Volume'],
          rows: [['CU', 71230, 120]],
          truncated: false,
        },
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: null,
        activeMaterialIds: [],
        lastHandoffAt: null,
      },
      learningMaterials: [],
      enterpriseAccess: {
        organizationName: 'Org A',
        accountName: 'alice',
        loggedIn: true,
        loggedInAt: '2026-04-10T00:00:00.000Z',
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: 'ent-abc',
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
            lastCheckedAt: '2026-04-10T00:00:00.000Z',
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
    });

    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      service: 'data-gateway',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/query'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      200,
      expect.objectContaining({
        success: true,
        result: expect.objectContaining({
          service: 'data-gateway',
          summary: expect.stringContaining('Mock market dataset manifest'),
        }),
        state: expect.objectContaining({
          connectors: [
            expect.objectContaining({
              service: 'data-gateway',
              status: 'connected',
              lastError: null,
              lastCheckedAt: expect.any(String),
            }),
            expect.anything(),
            expect.anything(),
          ],
          auditEvents: [
            expect.objectContaining({
              action: 'connector-query-success',
              target: 'data-gateway',
            }),
          ],
        }),
      }),
    );
    expect(setSettingMock).toHaveBeenCalledWith(
      'enterpriseAccess',
      expect.objectContaining({
        connectors: [
          expect.objectContaining({
            service: 'data-gateway',
            status: 'connected',
            lastError: null,
            lastCheckedAt: expect.any(String),
          }),
          expect.anything(),
          expect.anything(),
        ],
      }),
    );
  });

  it('persists enterprise connector query errors back into connector state', async () => {
    getAllSettingsMock.mockResolvedValueOnce({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'quotes.csv',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'csv',
        lastAction: 'handoff-chat',
        selectedSheetName: 'Sheet1',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [],
        previews: [
          {
            sheetName: 'Sheet1',
            totalRows: 3,
            totalColumns: 3,
            columns: ['Symbol', 'Price', 'Volume'],
            rows: [['CU', 71230, 120]],
            truncated: false,
          },
        ],
        preview: {
          sheetName: 'Sheet1',
          totalRows: 3,
          totalColumns: 3,
          columns: ['Symbol', 'Price', 'Volume'],
          rows: [['CU', 71230, 120]],
          truncated: false,
        },
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: null,
        activeMaterialIds: [],
        lastHandoffAt: null,
      },
      learningMaterials: [],
      enterpriseAccess: {
        organizationName: 'Org A',
        accountName: 'alice',
        loggedIn: true,
        loggedInAt: '2026-04-10T00:00:00.000Z',
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: 'ent-abc',
        tokenIssuedAt: '2026-04-10T00:00:00.000Z',
        tokenExpiresAt: '2026-04-10T08:00:00.000Z',
        connectors: [
          {
            service: 'data-gateway',
            label: 'Data Gateway',
            transportMode: 'http',
            status: 'connected',
            endpoint: 'https://enterprise.local/data-gateway',
            requestPath: '/gateway/query',
            queryParamsJson: '{"tenant":"metal"}',
            authHeaderName: 'X-API-Key',
            authToken: 'static-token-456',
            extraHeadersJson: '',
            lastCheckedAt: null,
            lastError: null,
          },
        ],
        auditEvents: [],
      },
    });
    queryEnterpriseConnectorMock.mockRejectedValueOnce(new Error('401 Unauthorized'));

    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      service: 'data-gateway',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/query'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(setSettingMock).toHaveBeenCalledWith(
      'enterpriseAccess',
      expect.objectContaining({
        connectors: [
          expect.objectContaining({
            service: 'data-gateway',
            status: 'error',
            lastError: '401 Unauthorized',
            lastCheckedAt: expect.any(String),
          }),
        ],
        auditEvents: [
          expect.objectContaining({
            action: 'connector-query-error',
            target: 'data-gateway',
          }),
        ],
      }),
    );
    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      502,
      expect.objectContaining({
        success: false,
        error: '401 Unauthorized',
        state: expect.objectContaining({
          connectors: [
            expect.objectContaining({
              service: 'data-gateway',
              status: 'error',
              lastError: '401 Unauthorized',
            }),
          ],
        }),
      }),
    );
  });

  it('returns connector test diagnostics for successful checks', async () => {
    getAllSettingsMock.mockResolvedValueOnce({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'quotes.csv',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'csv',
        lastAction: 'handoff-chat',
        selectedSheetName: 'Sheet1',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [],
        previews: [],
        preview: null,
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: null,
        activeMaterialIds: [],
        lastHandoffAt: null,
      },
      learningMaterials: [],
      enterpriseAccess: {
        organizationName: 'Org A',
        accountName: 'alice',
        loggedIn: true,
        loggedInAt: '2026-04-10T00:00:00.000Z',
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: 'ent-abc',
        tokenIssuedAt: '2026-04-10T00:00:00.000Z',
        tokenExpiresAt: '2026-04-10T08:00:00.000Z',
        connectors: [
          {
            service: 'data-gateway',
            label: 'Data Gateway',
            transportMode: 'http',
            status: 'idle',
            endpoint: 'https://enterprise.local/data-gateway',
            requestPath: '/gateway/query',
            queryParamsJson: '{"tenant":"metal"}',
            authHeaderName: 'X-API-Key',
            authToken: 'static-token-456',
            extraHeadersJson: '{"X-Workspace":"macro"}',
            lastCheckedAt: null,
            lastError: null,
          },
        ],
        auditEvents: [],
      },
    });

    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      service: 'data-gateway',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/test'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      200,
      expect.objectContaining({
        success: true,
        result: expect.objectContaining({
          service: 'data-gateway',
          transportMode: 'http',
          reachable: true,
          authenticated: true,
          requestUrl: 'https://enterprise.local/gateway/query?tenant=metal',
          suggestions: [
            '当前配置未发现明显静态问题，可继续用预览返回数据验证业务 payload。',
          ],
          stages: [
            expect.objectContaining({ key: 'network', status: 'success' }),
            expect.objectContaining({ key: 'auth', status: 'success' }),
            expect.objectContaining({ key: 'payload', status: 'success' }),
          ],
        }),
      }),
    );
  });

  it('returns connector test diagnostics for authentication failures', async () => {
    getAllSettingsMock.mockResolvedValueOnce({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'quotes.csv',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'csv',
        lastAction: 'handoff-chat',
        selectedSheetName: 'Sheet1',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [],
        previews: [],
        preview: null,
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: null,
        activeMaterialIds: [],
        lastHandoffAt: null,
      },
      learningMaterials: [],
      enterpriseAccess: {
        organizationName: 'Org A',
        accountName: 'alice',
        loggedIn: true,
        loggedInAt: '2026-04-10T00:00:00.000Z',
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: 'ent-abc',
        tokenIssuedAt: '2026-04-10T00:00:00.000Z',
        tokenExpiresAt: '2026-04-10T08:00:00.000Z',
        connectors: [
          {
            service: 'data-gateway',
            label: 'Data Gateway',
            transportMode: 'http',
            status: 'idle',
            endpoint: 'https://enterprise.local/data-gateway',
            requestPath: '/gateway/query',
            queryParamsJson: '{"tenant":"metal"}',
            authHeaderName: 'X-API-Key',
            authToken: 'static-token-456',
            extraHeadersJson: '',
            lastCheckedAt: null,
            lastError: null,
          },
        ],
        auditEvents: [],
      },
    });
    queryEnterpriseConnectorMock.mockRejectedValueOnce(new Error('401 Unauthorized'));

    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      service: 'data-gateway',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/enterprise-access/test'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      502,
      expect.objectContaining({
        success: false,
        error: '401 Unauthorized',
        result: expect.objectContaining({
          service: 'data-gateway',
          transportMode: 'http',
          reachable: true,
          authenticated: false,
          requestUrl: 'https://enterprise.local/gateway/query?tenant=metal',
          suggestions: [
            '检查 auth header、静态 token、企业账号权限是否匹配当前 connector。',
          ],
          stages: [
            expect.objectContaining({ key: 'network', status: 'success' }),
            expect.objectContaining({ key: 'auth', status: 'error' }),
            expect.objectContaining({ key: 'payload', status: 'warning' }),
          ],
        }),
      }),
    );
  });

  it('switches the active Excel Companion sheet preview', async () => {
    getAllSettingsMock.mockResolvedValueOnce({
      workbenchMode: 'mixed',
      excelAddinBridgeToken: 'bridge-token-123',
      excelAddinPairingCode: 'PAIR-1234',
      excelCompanion: {
        status: 'ready',
        fileName: 'multi.xlsx',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'xlsx',
        lastAction: 'import',
        selectedSheetName: 'Quotes',
        analysisScope: 'worksheet',
        rangeStartRow: 1,
        rangeEndRow: 1,
        sheets: [
          { name: 'Quotes', rowCount: 1, columnCount: 2 },
          { name: 'Daily', rowCount: 1, columnCount: 2 },
        ],
        previews: [
          {
            sheetName: 'Quotes',
            totalRows: 1,
            totalColumns: 2,
            columns: ['Symbol', 'Price'],
            rows: [['CU', 71230]],
            truncated: false,
          },
          {
            sheetName: 'Daily',
            totalRows: 1,
            totalColumns: 2,
            columns: ['Date', 'Close'],
            rows: [['2026-04-10', 8123]],
            truncated: false,
          },
        ],
        preview: {
          sheetName: 'Quotes',
          totalRows: 1,
          totalColumns: 2,
          columns: ['Symbol', 'Price'],
          rows: [['CU', 71230]],
          truncated: false,
        },
        errorMessage: null,
      },
      researchContext: {
        activeExcelContext: null,
        activeMaterialIds: [],
        lastHandoffAt: null,
      },
      learningMaterials: [],
      enterpriseAccess: {
        organizationName: '',
        accountName: '',
        loggedIn: false,
        loggedInAt: null,
        deviceRegistered: false,
        deviceRegisteredAt: null,
        accessToken: null,
        tokenIssuedAt: null,
        tokenExpiresAt: null,
        connectors: [],
        auditEvents: [],
      },
    });

    const { handleWorkbenchRoutes } = await import('@electron/api/routes/workbench');
    parseJsonBodyMock.mockResolvedValueOnce({
      sheetName: 'Daily',
    });

    await handleWorkbenchRoutes(
      { method: 'POST' } as IncomingMessage,
      {} as ServerResponse,
      new URL('http://127.0.0.1:13210/api/workbench/excel-companion/select-sheet'),
      {
        gatewayManager: {
          getStatus: () => ({ state: 'running', port: 18789 }),
        },
      } as never,
    );

    expect(setSettingMock).toHaveBeenCalledWith(
      'excelCompanion',
      expect.objectContaining({
        selectedSheetName: 'Daily',
        preview: expect.objectContaining({
          sheetName: 'Daily',
          columns: ['Date', 'Close'],
        }),
      }),
    );
    expect(sendJsonMock).toHaveBeenCalledWith(
      expect.anything(),
      200,
      expect.objectContaining({
        success: true,
        state: expect.objectContaining({
          selectedSheetName: 'Daily',
        }),
      }),
    );
  });
});
