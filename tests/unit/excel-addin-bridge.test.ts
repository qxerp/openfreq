import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { ExcelContextPayload } from '../../shared/excel-context';

describe('excel add-in desktop bridge helpers', () => {
  beforeEach(() => {
    vi.restoreAllMocks();
    localStorage.clear();
  });

  it('tracks pairing and push timestamps locally', async () => {
    const fetchMock = vi.fn()
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: vi.fn().mockResolvedValue({
          desktopBridge: {
            hostApiBaseUrl: 'http://127.0.0.1:13210',
            excelAddinBridgeToken: 'bridge-token-123',
          },
        }),
      })
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
      });
    vi.stubGlobal('fetch', fetchMock);

    const {
      loadDesktopBridgeMeta,
      markDesktopBridgePaired,
      pushContextToDesktop,
    } = await import('../../apps/excel-addin/src/lib/desktop-bridge');

    expect(loadDesktopBridgeMeta()).toEqual({
      lastPairedAt: null,
      lastPushedAt: null,
    });

    const pairedMeta = markDesktopBridgePaired();
    expect(pairedMeta.lastPairedAt).toMatch(/\d{4}-\d{2}-\d{2}T/);

    const context: ExcelContextPayload = {
      source: 'excel-addin',
      fileName: null,
      workbookName: 'Copper Workbook',
      sheetName: '行情',
      importedAt: '2026-04-10T00:00:00.000Z',
      sourceType: 'live-workbook',
      totalRows: 10,
      totalColumns: 3,
      columns: ['Date', 'Close', 'Volume'],
      previewRows: [['2026-04-10', 71230, 120]],
      selection: {
        kind: 'range',
        name: '行情',
        address: '行情!A1:C11',
        rowCount: 11,
        columnCount: 3,
        seriesCount: null,
      },
    };

    await pushContextToDesktop(
      {
        baseUrl: 'http://127.0.0.1:13210',
        excelAddinBridgeToken: 'bridge-token-123',
      },
      context,
    );

    expect(loadDesktopBridgeMeta().lastPushedAt).toMatch(/\d{4}-\d{2}-\d{2}T/);
  });

  it('imports bridge config from workbench runtime json shape', async () => {
    const { importDesktopBridgeConfig } = await import('../../apps/excel-addin/src/lib/desktop-bridge');

    expect(importDesktopBridgeConfig(JSON.stringify({
      hostApiBaseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    }))).toEqual({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    });
  });

  it('pushes excel context to desktop with bridge bearer token', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
    });
    vi.stubGlobal('fetch', fetchMock);

    const { pushContextToDesktop } = await import('../../apps/excel-addin/src/lib/desktop-bridge');

    const context: ExcelContextPayload = {
      source: 'excel-addin',
      fileName: null,
      workbookName: 'Copper Workbook',
      sheetName: '行情',
      importedAt: '2026-04-10T00:00:00.000Z',
      sourceType: 'live-workbook',
      totalRows: 10,
      totalColumns: 3,
      columns: ['Date', 'Close', 'Volume'],
      previewRows: [['2026-04-10', 71230, 120]],
      selection: {
        kind: 'range',
        name: '行情',
        address: '行情!A1:C11',
        rowCount: 11,
        columnCount: 3,
        seriesCount: null,
      },
    };

    await pushContextToDesktop(
      {
        baseUrl: 'http://127.0.0.1:13210',
        excelAddinBridgeToken: 'bridge-token-123',
      },
      context,
    );

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:13210/api/workbench/context',
      expect.objectContaining({
        method: 'PUT',
        headers: expect.objectContaining({
          Authorization: 'Bearer bridge-token-123',
          'Content-Type': 'application/json',
        }),
      }),
    );
  });

  it('pairs desktop bridge from pairing code', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      statusText: 'OK',
      json: vi.fn().mockResolvedValue({
        desktopBridge: {
          hostApiBaseUrl: 'http://127.0.0.1:13210',
          excelAddinBridgeToken: 'bridge-token-123',
        },
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const { pairDesktopBridge } = await import('../../apps/excel-addin/src/lib/desktop-bridge');

    await expect(pairDesktopBridge('http://127.0.0.1:13210', 'abcd1234')).resolves.toEqual({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    });

    expect(fetchMock).toHaveBeenCalledWith(
      'http://127.0.0.1:13210/api/workbench/excel-addin/pair',
      expect.objectContaining({
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          pairingCode: 'ABCD1234',
        }),
      }),
    );
  });

  it('auto-detects desktop bridge by trying local candidates', async () => {
    const fetchMock = vi.fn()
      .mockRejectedValueOnce(new Error('connect ECONNREFUSED'))
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        statusText: 'OK',
        json: vi.fn().mockResolvedValue({
          desktopBridge: {
            hostApiBaseUrl: 'http://127.0.0.1:13211',
            excelAddinBridgeToken: 'bridge-token-456',
          },
        }),
      });
    vi.stubGlobal('fetch', fetchMock);

    const { autoDetectDesktopBridge } = await import('../../apps/excel-addin/src/lib/desktop-bridge');

    await expect(autoDetectDesktopBridge('pair-1234', 'http://127.0.0.1:13211')).resolves.toEqual({
      baseUrl: 'http://127.0.0.1:13211',
      excelAddinBridgeToken: 'bridge-token-456',
    });

    expect(fetchMock).toHaveBeenNthCalledWith(
      1,
      'http://127.0.0.1:13211/api/workbench/excel-addin/pair',
      expect.any(Object),
    );
    expect(fetchMock).toHaveBeenNthCalledWith(
      2,
      'http://127.0.0.1:13210/api/workbench/excel-addin/pair',
      expect.any(Object),
    );
  });
});
