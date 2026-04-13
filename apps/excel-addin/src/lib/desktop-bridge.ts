import type { ExcelContextPayload } from '../../../../shared/excel-context';

export interface DesktopBridgeConfig {
  baseUrl: string;
  excelAddinBridgeToken: string;
}

export interface DesktopBridgePairResult {
  baseUrl: string;
  excelAddinBridgeToken: string;
}

export interface DesktopBridgeMeta {
  lastPairedAt: string | null;
  lastPushedAt: string | null;
}

const CONFIG_KEY = 'openfreq:excel-addin:desktop-bridge';
const META_KEY = 'openfreq:excel-addin:desktop-bridge-meta';
const DEFAULT_BASE_URL = 'http://127.0.0.1:13210';

export function loadDesktopBridgeConfig(): DesktopBridgeConfig {
  try {
    const raw = localStorage.getItem(CONFIG_KEY);
    if (!raw) {
      return {
        baseUrl: DEFAULT_BASE_URL,
        excelAddinBridgeToken: '',
      };
    }
    const parsed = JSON.parse(raw) as Partial<DesktopBridgeConfig>;
    return {
      baseUrl: parsed.baseUrl || DEFAULT_BASE_URL,
      excelAddinBridgeToken: parsed.excelAddinBridgeToken || '',
    };
  } catch {
    return {
      baseUrl: DEFAULT_BASE_URL,
      excelAddinBridgeToken: '',
    };
  }
}

export function saveDesktopBridgeConfig(config: DesktopBridgeConfig): void {
  localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
}

export function loadDesktopBridgeMeta(): DesktopBridgeMeta {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (!raw) {
      return {
        lastPairedAt: null,
        lastPushedAt: null,
      };
    }
    const parsed = JSON.parse(raw) as Partial<DesktopBridgeMeta>;
    return {
      lastPairedAt: parsed.lastPairedAt || null,
      lastPushedAt: parsed.lastPushedAt || null,
    };
  } catch {
    return {
      lastPairedAt: null,
      lastPushedAt: null,
    };
  }
}

export function saveDesktopBridgeMeta(meta: DesktopBridgeMeta): void {
  localStorage.setItem(META_KEY, JSON.stringify(meta));
}

export async function pushContextToDesktop(
  config: DesktopBridgeConfig,
  context: ExcelContextPayload,
): Promise<void> {
  const response = await fetch(`${config.baseUrl.replace(/\/$/, '')}/api/workbench/context`, {
    method: 'PUT',
    headers: {
      'Content-Type': 'application/json',
      ...(config.excelAddinBridgeToken ? { Authorization: `Bearer ${config.excelAddinBridgeToken}` } : {}),
    },
    body: JSON.stringify({
      activeExcelContext: context,
      lastHandoffAt: new Date().toISOString(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Desktop bridge failed: ${response.status} ${response.statusText}`);
  }

  const meta = loadDesktopBridgeMeta();
  saveDesktopBridgeMeta({
    ...meta,
    lastPushedAt: new Date().toISOString(),
  });
}

export async function pairDesktopBridge(
  baseUrl: string,
  pairingCode: string,
): Promise<DesktopBridgePairResult> {
  const response = await fetch(`${baseUrl.replace(/\/$/, '')}/api/workbench/excel-addin/pair`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      pairingCode: pairingCode.trim().toUpperCase(),
    }),
  });

  if (!response.ok) {
    throw new Error(`Desktop pairing failed: ${response.status} ${response.statusText}`);
  }

  const payload = await response.json() as {
    desktopBridge?: {
      hostApiBaseUrl?: string;
      excelAddinBridgeToken?: string;
    };
  };

  return {
    baseUrl: payload.desktopBridge?.hostApiBaseUrl || baseUrl,
    excelAddinBridgeToken: payload.desktopBridge?.excelAddinBridgeToken || '',
  };
}

function listCandidateBaseUrls(baseUrlHint?: string): string[] {
  const candidates = new Set<string>();
  const trimmedHint = baseUrlHint?.trim();

  if (trimmedHint) {
    candidates.add(trimmedHint.replace(/\/$/, ''));
  }

  candidates.add(DEFAULT_BASE_URL);
  candidates.add('http://localhost:13210');

  for (let port = 13211; port <= 13215; port += 1) {
    candidates.add(`http://127.0.0.1:${port}`);
    candidates.add(`http://localhost:${port}`);
  }

  return [...candidates];
}

export async function autoDetectDesktopBridge(
  pairingCode: string,
  baseUrlHint?: string,
): Promise<DesktopBridgePairResult> {
  const normalizedPairingCode = pairingCode.trim();
  if (!normalizedPairingCode) {
    throw new Error('Pairing code is required for desktop auto-detect.');
  }

  const candidates = listCandidateBaseUrls(baseUrlHint);
  let lastError: Error | null = null;

  for (const candidate of candidates) {
    try {
      return await pairDesktopBridge(candidate, normalizedPairingCode);
    } catch (error) {
      lastError = error instanceof Error ? error : new Error('Desktop pairing failed.');
    }
  }

  throw lastError ?? new Error('Desktop auto-detect failed.');
}

export function markDesktopBridgePaired(): DesktopBridgeMeta {
  const meta = loadDesktopBridgeMeta();
  const nextMeta = {
    ...meta,
    lastPairedAt: new Date().toISOString(),
  };
  saveDesktopBridgeMeta(nextMeta);
  return nextMeta;
}

export function importDesktopBridgeConfig(raw: string): DesktopBridgeConfig {
  const parsed = JSON.parse(raw) as Partial<{
    hostApiBaseUrl: string;
    excelAddinBridgeToken: string;
    baseUrl: string;
  }>;

  return {
    baseUrl: parsed.hostApiBaseUrl || parsed.baseUrl || DEFAULT_BASE_URL,
    excelAddinBridgeToken: parsed.excelAddinBridgeToken || '',
  };
}
