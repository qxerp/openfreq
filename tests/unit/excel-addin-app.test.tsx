import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';

const loadDesktopBridgeConfigMock = vi.fn();
const loadDesktopBridgeMetaMock = vi.fn();
const autoDetectDesktopBridgeMock = vi.fn();
const pairDesktopBridgeMock = vi.fn();
const pushContextToDesktopMock = vi.fn();
const saveDesktopBridgeConfigMock = vi.fn();
const markDesktopBridgePairedMock = vi.fn();
const captureWorkbookContextMock = vi.fn();

vi.mock('../../apps/excel-addin/src/lib/desktop-bridge', () => ({
  autoDetectDesktopBridge: (...args: unknown[]) => autoDetectDesktopBridgeMock(...args),
  importDesktopBridgeConfig: vi.fn(),
  loadDesktopBridgeConfig: () => loadDesktopBridgeConfigMock(),
  loadDesktopBridgeMeta: () => loadDesktopBridgeMetaMock(),
  markDesktopBridgePaired: () => markDesktopBridgePairedMock(),
  pairDesktopBridge: (...args: unknown[]) => pairDesktopBridgeMock(...args),
  pushContextToDesktop: (...args: unknown[]) => pushContextToDesktopMock(...args),
  saveDesktopBridgeConfig: (...args: unknown[]) => saveDesktopBridgeConfigMock(...args),
}));

vi.mock('../../apps/excel-addin/src/lib/excel-context', () => ({
  captureWorkbookContext: (...args: unknown[]) => captureWorkbookContextMock(...args),
}));

describe('ExcelAddinApp', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    loadDesktopBridgeConfigMock.mockReturnValue({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: '',
    });
    loadDesktopBridgeMetaMock.mockReturnValue({
      lastPairedAt: null,
      lastPushedAt: null,
    });
    markDesktopBridgePairedMock.mockReturnValue({
      lastPairedAt: '2026-04-10T08:00:00.000Z',
      lastPushedAt: null,
    });
    autoDetectDesktopBridgeMock.mockResolvedValue({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    });
    pairDesktopBridgeMock.mockResolvedValue({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    });
    pushContextToDesktopMock.mockResolvedValue(undefined);
    captureWorkbookContextMock.mockResolvedValue({
      context: {
        source: 'excel-addin',
        fileName: null,
        workbookName: 'Copper Workbook',
        sheetName: 'Sheet1',
        importedAt: '2026-04-10T00:00:00.000Z',
        sourceType: 'live-workbook',
        totalRows: 10,
        totalColumns: 3,
        columns: ['Date', 'Close', 'Volume'],
        previewRows: [['2026-04-10', 71230, 120]],
        selection: {
          kind: 'range',
          name: 'Sheet1',
          address: 'Sheet1!A1:C11',
          rowCount: 11,
          columnCount: 3,
          seriesCount: null,
        },
      },
      tables: [],
      charts: [],
    });

    vi.stubGlobal('Office', {
      context: {
        host: 'Excel',
        platform: 'PC',
      },
      onReady: (callback: () => void) => {
        callback();
        return Promise.resolve();
      },
    });
  });

  it('auto-detects desktop pairing from pairing code and updates connection status', async () => {
    const { ExcelAddinApp } = await import('../../apps/excel-addin/src/App');

    render(<ExcelAddinApp />);

    fireEvent.change(screen.getByLabelText('Pairing Code'), {
      target: { value: 'pair-1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Auto Detect Desktop' }));

    await waitFor(() => {
      expect(autoDetectDesktopBridgeMock).toHaveBeenCalledWith('pair-1234', 'http://127.0.0.1:13210');
    });

    expect(saveDesktopBridgeConfigMock).toHaveBeenCalledWith({
      baseUrl: 'http://127.0.0.1:13210',
      excelAddinBridgeToken: 'bridge-token-123',
    });
    expect(screen.getByText('Paired')).toBeVisible();
    expect(screen.getByText('Desktop bridge auto-detected at http://127.0.0.1:13210.')).toBeVisible();
  });

  it('requires pairing before allowing workbook push', async () => {
    const { ExcelAddinApp } = await import('../../apps/excel-addin/src/App');

    render(<ExcelAddinApp />);

    const pushButton = screen.getByRole('button', { name: 'Push To Desktop Runtime' });
    expect(pushButton).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Pairing Code'), {
      target: { value: 'pair-1234' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Auto Detect Desktop' }));

    await waitFor(() => {
      expect(screen.getByText('Paired')).toBeVisible();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Read Workbook Context' }));

    await waitFor(() => {
      expect(captureWorkbookContextMock).toHaveBeenCalledTimes(1);
    });

    await waitFor(() => {
      expect(screen.getByRole('button', { name: 'Push To Desktop Runtime' })).toBeEnabled();
    });

    fireEvent.click(screen.getByRole('button', { name: 'Push To Desktop Runtime' }));

    await waitFor(() => {
      expect(pushContextToDesktopMock).toHaveBeenCalledWith(
        {
          baseUrl: 'http://127.0.0.1:13210',
          excelAddinBridgeToken: 'bridge-token-123',
        },
        expect.objectContaining({
          workbookName: 'Copper Workbook',
        }),
      );
    });
  });
});
