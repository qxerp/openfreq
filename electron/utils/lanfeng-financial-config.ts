import { withConfigLock } from './config-mutex';
import { readOpenClawConfig, writeOpenClawConfig, type ChannelConfigData } from './channel-config';

const LANFENG_FINANCIAL_PLUGIN_ID = 'lanfeng_financial_data';
const LEGACY_WIND_FINANCIAL_PLUGIN_ID = 'wind_financial_data';
const DEFAULT_TIMEOUT_MS = 30_000;

export interface LanfengFinancialConfig {
  url: string;
  headers: Record<string, string>;
  requestTimeoutMs: number;
  defaultSessionId: string;
}

export interface LanfengFinancialConfigInput {
  url?: string;
  headers?: Record<string, string>;
  requestTimeoutMs?: number;
  defaultSessionId?: string;
}

function normalizeApiOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProtocol).origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function resolveDefaultWorkflowUrl(): string {
  const selectedOrigin = normalizeApiOrigin(
    process.env.CLAWX_LANFENG_API_ORIGIN || '',
  );
  if (selectedOrigin) {
    return `${selectedOrigin}/agentweb/v1/workflows/run`;
  }
  return 'https://wx.wind.com.cn/agentweb/v1/workflows/run';
}

function getConfiguredPluginEntry(config: ChannelConfigData): unknown {
  return config.plugins?.entries?.[LANFENG_FINANCIAL_PLUGIN_ID]
    ?? config.plugins?.entries?.[LEGACY_WIND_FINANCIAL_PLUGIN_ID];
}

function normalizeHeaders(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const next: Record<string, string> = {};
  for (const [rawKey, rawValue] of Object.entries(raw)) {
    const key = rawKey.trim();
    if (!key || typeof rawValue !== 'string') continue;
    const value = rawValue.trim();
    if (!value) continue;
    next[key] = value;
  }
  return next;
}

function normalizeLanfengFinancialConfig(raw: unknown): LanfengFinancialConfig {
  const source = raw && typeof raw === 'object' && !Array.isArray(raw)
    ? raw as Record<string, unknown>
    : {};
  const requestTimeoutMs = typeof source.requestTimeoutMs === 'number' && Number.isFinite(source.requestTimeoutMs)
    ? Math.max(1_000, Math.floor(source.requestTimeoutMs))
    : DEFAULT_TIMEOUT_MS;
  const defaultSessionId = typeof source.defaultSessionId === 'string'
    ? source.defaultSessionId.trim()
    : '';

  return {
    url: typeof source.url === 'string' && source.url.trim()
      ? source.url.trim()
      : resolveDefaultWorkflowUrl(),
    headers: normalizeHeaders(source.headers),
    requestTimeoutMs,
    defaultSessionId,
  };
}

export async function getLanfengFinancialConfig(): Promise<LanfengFinancialConfig> {
  const config = await readOpenClawConfig();
  return normalizeLanfengFinancialConfig(config.plugins?.entries?.[LANFENG_FINANCIAL_PLUGIN_ID]);
}

export async function saveLanfengFinancialConfig(input: LanfengFinancialConfigInput): Promise<LanfengFinancialConfig> {
  return await withConfigLock(async () => {
    const config = await readOpenClawConfig();
    if (!config.plugins) {
      config.plugins = {};
    }

    config.plugins.enabled = true;

    const allow = Array.isArray(config.plugins.allow) ? [...config.plugins.allow] : [];
    if (!allow.includes(LANFENG_FINANCIAL_PLUGIN_ID)) {
      allow.push(LANFENG_FINANCIAL_PLUGIN_ID);
    }
    if (!allow.includes(LEGACY_WIND_FINANCIAL_PLUGIN_ID)) {
      allow.push(LEGACY_WIND_FINANCIAL_PLUGIN_ID);
    }
    config.plugins.allow = allow;

    if (!config.plugins.entries) {
      config.plugins.entries = {};
    }

    const existingEntry = config.plugins.entries[LANFENG_FINANCIAL_PLUGIN_ID]
      ?? config.plugins.entries[LEGACY_WIND_FINANCIAL_PLUGIN_ID];
    const baseEntry: ChannelConfigData =
      existingEntry && typeof existingEntry === 'object' && !Array.isArray(existingEntry)
        ? { ...existingEntry }
        : {};

    baseEntry.enabled = true;
    baseEntry.url = typeof input.url === 'string' && input.url.trim()
      ? input.url.trim()
      : resolveDefaultWorkflowUrl();
    baseEntry.headers = normalizeHeaders(input.headers);
    baseEntry.requestTimeoutMs = typeof input.requestTimeoutMs === 'number' && Number.isFinite(input.requestTimeoutMs)
      ? Math.max(1_000, Math.floor(input.requestTimeoutMs))
      : DEFAULT_TIMEOUT_MS;

    const normalizedSessionId = typeof input.defaultSessionId === 'string'
      ? input.defaultSessionId.trim()
      : '';
    if (normalizedSessionId) {
      baseEntry.defaultSessionId = normalizedSessionId;
    } else {
      delete baseEntry.defaultSessionId;
    }

    config.plugins.entries[LANFENG_FINANCIAL_PLUGIN_ID] = { ...baseEntry };
    config.plugins.entries[LEGACY_WIND_FINANCIAL_PLUGIN_ID] = { ...baseEntry };
    await writeOpenClawConfig(config);

    return normalizeLanfengFinancialConfig(baseEntry);
  });
}


