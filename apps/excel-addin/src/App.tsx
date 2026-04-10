import { useEffect, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import type { ExcelWorkbookSnapshot } from './lib/excel-context';
import { captureWorkbookContext } from './lib/excel-context';
import {
  autoDetectDesktopBridge,
  importDesktopBridgeConfig,
  loadDesktopBridgeConfig,
  loadDesktopBridgeMeta,
  markDesktopBridgePaired,
  pairDesktopBridge,
  pushContextToDesktop,
  saveDesktopBridgeConfig,
  type DesktopBridgeConfig,
} from './lib/desktop-bridge';

export function ExcelAddinApp() {
  const [officeReady, setOfficeReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [snapshot, setSnapshot] = useState<ExcelWorkbookSnapshot | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [bridgeConfig, setBridgeConfig] = useState<DesktopBridgeConfig>(loadDesktopBridgeConfig);
  const [bridgeMeta, setBridgeMeta] = useState(loadDesktopBridgeMeta);
  const [bridgeStatus, setBridgeStatus] = useState<string | null>(null);
  const [bridgeImportRaw, setBridgeImportRaw] = useState('');
  const [pairingCode, setPairingCode] = useState('');
  const [advancedOpen, setAdvancedOpen] = useState(false);

  useEffect(() => {
    void Office.onReady(() => {
      setOfficeReady(true);
    });
  }, []);

  const contextJson = useMemo(() => (
    snapshot ? JSON.stringify(snapshot.context, null, 2) : ''
  ), [snapshot]);

  const refreshContext = async () => {
    setLoading(true);
    setError(null);
    try {
      const nextSnapshot = await captureWorkbookContext();
      setSnapshot(nextSnapshot);
    } catch (nextError) {
      setError(nextError instanceof Error ? nextError.message : 'Failed to read Excel workbook context.');
    } finally {
      setLoading(false);
    }
  };

  const copyContext = async () => {
    if (!contextJson) {
      return;
    }
    await navigator.clipboard.writeText(contextJson);
    setBridgeStatus('Context payload copied to clipboard.');
  };

  const pushToDesktop = async () => {
    if (!snapshot) {
      return;
    }
    setBridgeStatus(null);
    saveDesktopBridgeConfig(bridgeConfig);
    try {
      await pushContextToDesktop(bridgeConfig, snapshot.context);
      setBridgeMeta(loadDesktopBridgeMeta());
      setBridgeStatus('Workbook context pushed to the OpenFreq desktop runtime.');
    } catch (nextError) {
      setBridgeStatus(nextError instanceof Error ? nextError.message : 'Desktop bridge failed.');
    }
  };

  const importBridgeConfig = () => {
    try {
      const nextConfig = importDesktopBridgeConfig(bridgeImportRaw);
      setBridgeConfig(nextConfig);
      saveDesktopBridgeConfig(nextConfig);
      setAdvancedOpen(true);
      setBridgeStatus('Desktop bridge config imported.');
    } catch (nextError) {
      setBridgeStatus(nextError instanceof Error ? nextError.message : 'Invalid bridge config JSON.');
    }
  };

  const pairWithDesktop = async () => {
    setBridgeStatus(null);
    try {
      const nextConfig = await pairDesktopBridge(bridgeConfig.baseUrl, pairingCode);
      setBridgeConfig(nextConfig);
      saveDesktopBridgeConfig(nextConfig);
      setBridgeMeta(markDesktopBridgePaired());
      setBridgeStatus('Desktop bridge paired. The bearer token has been loaded automatically.');
    } catch (nextError) {
      setBridgeStatus(nextError instanceof Error ? nextError.message : 'Desktop pairing failed.');
    }
  };

  const autoDetectAndPair = async () => {
    setBridgeStatus(null);
    try {
      const nextConfig = await autoDetectDesktopBridge(pairingCode, bridgeConfig.baseUrl);
      setBridgeConfig(nextConfig);
      saveDesktopBridgeConfig(nextConfig);
      setBridgeMeta(markDesktopBridgePaired());
      setBridgeStatus(`Desktop bridge auto-detected at ${nextConfig.baseUrl}.`);
    } catch (nextError) {
      setBridgeStatus(nextError instanceof Error ? nextError.message : 'Desktop auto-detect failed.');
    }
  };

  const isPaired = bridgeConfig.excelAddinBridgeToken.trim().length > 0;
  const canPair = pairingCode.trim().length > 0;
  const canPush = !!snapshot && isPaired;
  const connectionSummary = isPaired
    ? `Paired with desktop runtime at ${bridgeConfig.baseUrl}`
    : 'Not paired yet. Use the pairing code from Research Workbench first.';

  return (
    <div style={{ minHeight: '100vh', padding: 20 }}>
      <div
        style={{
          maxWidth: 960,
          margin: '0 auto',
          display: 'grid',
          gap: 16,
        }}
      >
        <section
          style={{
            padding: 24,
            borderRadius: 24,
            background: 'rgba(255,255,255,0.92)',
            boxShadow: '0 16px 40px rgba(20, 32, 51, 0.08)',
          }}
        >
          <p style={{ margin: 0, fontSize: 12, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#6b7280' }}>
            OpenFreq Excel Add-in
          </p>
          <h1 style={{ margin: '12px 0 0', fontSize: 36 }}>Workbook Context Bridge</h1>
          <p style={{ margin: '12px 0 0', lineHeight: 1.7, color: '#475569' }}>
            Capture the active workbook, selected range, tables, and charts from Excel, then hand that context to the OpenFreq desktop runtime.
          </p>

          <div style={{ display: 'grid', gap: 12, marginTop: 20 }}>
            <label style={fieldLabel}>
              Pairing Code
              <input
                value={pairingCode}
                onChange={(event) => setPairingCode(event.target.value)}
                placeholder="Paste the pairing code from Research Workbench"
                style={textInput}
              />
            </label>
            <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
              <button
                type="button"
                disabled={!canPair}
                onClick={() => void autoDetectAndPair()}
                style={primaryButton}
              >
                Auto Detect Desktop
              </button>
              <button
                type="button"
                disabled={!canPair}
                onClick={() => void pairWithDesktop()}
                style={secondaryButton}
              >
                Pair With Current Address
              </button>
            </div>
          </div>

          <div style={{ display: 'flex', gap: 12, marginTop: 20, flexWrap: 'wrap' }}>
            <button
              type="button"
              disabled={!officeReady || loading}
              onClick={() => void refreshContext()}
              style={primaryButton}
            >
              {loading ? 'Refreshing…' : 'Read Workbook Context'}
            </button>
            <button
              type="button"
              disabled={!snapshot}
              onClick={() => void copyContext()}
              style={secondaryButton}
            >
              Copy Context JSON
            </button>
            <button
              type="button"
              disabled={!canPush}
              onClick={() => void pushToDesktop()}
              style={secondaryButton}
            >
              Push To Desktop Runtime
            </button>
          </div>

          <div style={{ marginTop: 16, display: 'grid', gap: 8 }}>
            <StatusLine label="Office host" value={officeReady ? `${Office.context.host} / ${Office.context.platform}` : 'Waiting for Office.js'} />
            <StatusLine label="Desktop bridge" value={bridgeStatus || connectionSummary} />
            {error ? <StatusLine label="Error" value={error} tone="error" /> : null}
          </div>

          <div style={{ display: 'grid', gap: 12, marginTop: 20, gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))' }}>
            <MetricCard
              label="Connection"
              value={isPaired ? 'Paired' : 'Waiting'}
              caption={bridgeConfig.baseUrl}
            />
            <MetricCard
              label="Last Paired"
              value={formatTimestamp(bridgeMeta.lastPairedAt)}
              caption="Saved locally in the add-in"
            />
            <MetricCard
              label="Last Push"
              value={formatTimestamp(bridgeMeta.lastPushedAt)}
              caption={canPush ? 'Ready to sync this workbook' : 'Pair and read workbook first'}
            />
          </div>
        </section>

        <section
          style={{
            padding: 24,
            borderRadius: 24,
            background: 'rgba(255,255,255,0.92)',
            boxShadow: '0 16px 40px rgba(20, 32, 51, 0.08)',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 22 }}>Advanced Setup</h2>
          <p style={{ margin: '12px 0 0', lineHeight: 1.7, color: '#475569' }}>
            Keep manual endpoint and token editing as a fallback. The normal path is pairing code plus auto-detect.
          </p>
          <details open={advancedOpen} onToggle={(event) => setAdvancedOpen((event.currentTarget as HTMLDetailsElement).open)} style={detailsBox}>
            <summary style={detailsSummary}>Manual Bridge Config</summary>
            <div style={{ display: 'grid', gap: 12, marginTop: 16 }}>
              <label style={fieldLabel}>
                Desktop Host API Base URL
                <input
                  value={bridgeConfig.baseUrl}
                  onChange={(event) => setBridgeConfig((current) => ({ ...current, baseUrl: event.target.value }))}
                  placeholder="http://127.0.0.1:13210"
                  style={textInput}
                />
              </label>
              <label style={fieldLabel}>
                Desktop Bearer Token
                <input
                  value={bridgeConfig.excelAddinBridgeToken}
                  onChange={(event) => setBridgeConfig((current) => ({ ...current, excelAddinBridgeToken: event.target.value }))}
                  placeholder="Paste Excel add-in bridge token"
                  style={textInput}
                />
              </label>
              <label style={fieldLabel}>
                Import Bridge JSON
                <textarea
                  value={bridgeImportRaw}
                  onChange={(event) => setBridgeImportRaw(event.target.value)}
                  placeholder='{"hostApiBaseUrl":"http://127.0.0.1:13210","excelAddinBridgeToken":"..."}'
                  style={{ ...textInput, minHeight: 110, resize: 'vertical' }}
                />
              </label>
              <div>
                <button type="button" onClick={importBridgeConfig} style={secondaryButton}>
                  Import Bridge Config
                </button>
              </div>
            </div>
          </details>
        </section>

        <section
          style={{
            padding: 24,
            borderRadius: 24,
            background: 'rgba(255,255,255,0.92)',
            boxShadow: '0 16px 40px rgba(20, 32, 51, 0.08)',
          }}
        >
          <h2 style={{ margin: 0, fontSize: 22 }}>Workbook Snapshot</h2>
          {snapshot ? (
            <div style={{ display: 'grid', gap: 16, marginTop: 16 }}>
              <SummaryGrid
                items={[
                  { label: 'Workbook', value: snapshot.context.workbookName },
                  { label: 'Worksheet', value: snapshot.context.sheetName },
                  { label: 'Selection', value: snapshot.context.selection?.address || 'n/a' },
                  { label: 'Rows / Cols', value: `${snapshot.context.totalRows} / ${snapshot.context.totalColumns}` },
                ]}
              />

              <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))' }}>
                <Card title="Tables">
                  {snapshot.tables.length ? snapshot.tables.map((table) => (
                    <p key={table.name} style={cardText}>
                      {table.name} · {table.address} · {table.rowCount} x {table.columnCount}
                    </p>
                  )) : <p style={cardText}>No tables detected on the active worksheet.</p>}
                </Card>

                <Card title="Charts">
                  {snapshot.charts.length ? snapshot.charts.map((chart) => (
                    <p key={chart.name} style={cardText}>
                      {chart.name} · {chart.seriesCount} series
                    </p>
                  )) : <p style={cardText}>No charts detected on the active worksheet.</p>}
                </Card>
              </div>

              <Card title="Context Payload">
                <pre
                  style={{
                    margin: 0,
                    overflowX: 'auto',
                    borderRadius: 16,
                    padding: 16,
                    background: '#0f172a',
                    color: '#e2e8f0',
                    fontSize: 12,
                    lineHeight: 1.6,
                  }}
                >
                  {contextJson}
                </pre>
              </Card>
            </div>
          ) : (
            <p style={{ margin: '16px 0 0', lineHeight: 1.7, color: '#475569' }}>
              Read workbook context to inspect the selected range and export a shared payload for the desktop runtime.
            </p>
          )}
        </section>
      </div>
    </div>
  );
}

function StatusLine({ label, value, tone = 'default' }: { label: string; value: string; tone?: 'default' | 'error' }) {
  return (
    <div style={{ color: tone === 'error' ? '#b91c1c' : '#334155', fontSize: 14 }}>
      <strong>{label}:</strong> {value}
    </div>
  );
}

function MetricCard({ label, value, caption }: { label: string; value: string; caption: string }) {
  return (
    <div style={{ borderRadius: 18, background: '#fff7ed', border: '1px solid #fdba74', padding: 14 }}>
      <div style={{ fontSize: 12, color: '#9a3412', textTransform: 'uppercase', letterSpacing: '0.08em' }}>{label}</div>
      <div style={{ marginTop: 8, fontWeight: 700, color: '#7c2d12' }}>{value}</div>
      <div style={{ marginTop: 6, fontSize: 12, lineHeight: 1.6, color: '#c2410c' }}>{caption}</div>
    </div>
  );
}

function formatTimestamp(value: string | null): string {
  if (!value) {
    return 'Never';
  }
  return new Date(value).toLocaleString('en-US');
}

function SummaryGrid({ items }: { items: Array<{ label: string; value: string }> }) {
  return (
    <div style={{ display: 'grid', gap: 12, gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))' }}>
      {items.map((item) => (
        <div
          key={item.label}
          style={{
            borderRadius: 18,
            background: '#f8fafc',
            border: '1px solid #e2e8f0',
            padding: 14,
          }}
        >
          <div style={{ fontSize: 12, color: '#64748b' }}>{item.label}</div>
          <div style={{ marginTop: 8, fontWeight: 600, color: '#0f172a' }}>{item.value}</div>
        </div>
      ))}
    </div>
  );
}

function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div style={{ borderRadius: 20, background: '#f8fafc', border: '1px solid #e2e8f0', padding: 16 }}>
      <h3 style={{ margin: 0, fontSize: 16 }}>{title}</h3>
      <div style={{ marginTop: 12 }}>{children}</div>
    </div>
  );
}

const cardText: CSSProperties = {
  margin: '0 0 8px',
  fontSize: 14,
  lineHeight: 1.6,
  color: '#334155',
};

const fieldLabel: CSSProperties = {
  display: 'grid',
  gap: 8,
  fontSize: 13,
  color: '#334155',
};

const textInput: CSSProperties = {
  borderRadius: 14,
  border: '1px solid #cbd5e1',
  padding: '12px 14px',
  background: '#fff',
};

const detailsBox: CSSProperties = {
  marginTop: 16,
  borderRadius: 20,
  border: '1px solid #e2e8f0',
  background: '#f8fafc',
  padding: 16,
};

const detailsSummary: CSSProperties = {
  cursor: 'pointer',
  fontWeight: 600,
  color: '#0f172a',
};

const primaryButton: CSSProperties = {
  border: 0,
  borderRadius: 999,
  padding: '12px 18px',
  background: '#f97316',
  color: '#fff',
  fontWeight: 600,
};

const secondaryButton: CSSProperties = {
  border: '1px solid #cbd5e1',
  borderRadius: 999,
  padding: '12px 18px',
  background: '#fff',
  color: '#0f172a',
  fontWeight: 600,
};
