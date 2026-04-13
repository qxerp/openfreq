/**
 * Persistent Storage
 * Electron-store wrapper for application settings
 */

import { randomBytes } from 'node:crypto';
import { app } from 'electron';
import type Store from 'electron-store';
import { normalizeWorkbenchMode, type WorkbenchMode } from '../../src/lib/workspace-persona';
import { resolveSupportedLanguage } from '../../shared/language';
import { createEmptyExcelCompanionState, normalizeExcelCompanionState } from './excel-companion';
import type { ExcelContextPayload } from '../../shared/excel-context';

// Lazy-load electron-store (ESM module)
let settingsStoreInstance: Store<AppSettings> | null = null;

/**
 * Generate a random token for gateway authentication
 */
function generateToken(): string {
  return `clawx-${randomBytes(16).toString('hex')}`;
}

function generatePairingCode(): string {
  return randomBytes(4).toString('hex').toUpperCase();
}

/**
 * Application settings schema
 */
export interface AppSettings {
  // General
  theme: 'light' | 'dark' | 'system';
  language: string;
  workbenchMode: WorkbenchMode;
  salutation: string;
  startMinimized: boolean;
  launchAtStartup: boolean;
  telemetryEnabled: boolean;
  machineId: string;
  hasReportedInstall: boolean;
  researchAssistantName: string;
  learningMaterials: {
    id: string;
    name: string;
    size: number;
    localPath: string;
    addedAt: string;
  }[];
  excelCompanion: ReturnType<typeof createEmptyExcelCompanionState>;
  researchContext: {
    activeExcelContext: ExcelContextPayload | null;
    activeMaterialIds: string[];
    lastHandoffAt: string | null;
  };
  enterpriseAccess: {
    backendBaseUrl: string;
    organizationName: string;
    accountName: string;
    loggedIn: boolean;
    loggedInAt: string | null;
    deviceRegistered: boolean;
    deviceRegisteredAt: string | null;
    accessToken: string | null;
    tokenIssuedAt: string | null;
    tokenExpiresAt: string | null;
    connectors: {
      service: 'data-gateway' | 'template-center' | 'report-service';
      label: string;
      transportMode: 'mock' | 'http';
      status: 'idle' | 'connected' | 'error';
      endpoint: string;
      requestPath: string;
      queryParamsJson: string;
      authHeaderName: string;
      authToken: string | null;
      extraHeadersJson: string;
      lastCheckedAt: string | null;
      lastError: string | null;
    }[];
    auditEvents: {
      id: string;
      action:
        | 'bootstrap'
        | 'login'
        | 'logout'
        | 'device-register'
        | 'device-revoke'
        | 'token-refresh'
        | 'connector-connect'
        | 'connector-disconnect'
        | 'connector-test-success'
        | 'connector-test-error'
        | 'connector-query-success'
        | 'connector-query-error'
        | 'research-context-update'
        | 'report-generate';
      target: string;
      actor: string;
      at: string;
      detail: string;
    }[];
  };

  // Gateway
  gatewayAutoStart: boolean;
  gatewayPort: number;
  gatewayToken: string;
  excelAddinBridgeToken: string;
  excelAddinPairingCode: string;
  proxyEnabled: boolean;
  proxyServer: string;
  proxyHttpServer: string;
  proxyHttpsServer: string;
  proxyAllServer: string;
  proxyBypassRules: string;

  // Update
  updateChannel: 'stable' | 'beta' | 'dev';
  autoCheckUpdate: boolean;
  autoDownloadUpdate: boolean;
  skippedVersions: string[];

  // UI State
  sidebarCollapsed: boolean;
  devModeUnlocked: boolean;

  // Presets
  selectedBundles: string[];
  enabledSkills: string[];
  disabledSkills: string[];
}

/**
 * Default settings
 */
function getSystemLocale(): string {
  const preferredLanguages = typeof app.getPreferredSystemLanguages === 'function'
    ? app.getPreferredSystemLanguages()
    : [];
  return preferredLanguages[0]
    || (typeof app.getLocale === 'function' ? app.getLocale() : '')
    || Intl.DateTimeFormat().resolvedOptions().locale
    || 'en';
}

function createDefaultSettings(): AppSettings {
  return {
    // General
    theme: 'system',
    language: resolveSupportedLanguage(getSystemLocale()),
    workbenchMode: 'personal',
    salutation: '主人',
    startMinimized: false,
    launchAtStartup: false,
    telemetryEnabled: true,
    machineId: '',
    hasReportedInstall: false,
    researchAssistantName: '我的小龙虾',
    learningMaterials: [],
    excelCompanion: createEmptyExcelCompanionState(),
    researchContext: {
      activeExcelContext: null,
      activeMaterialIds: [],
      lastHandoffAt: null,
    },
    enterpriseAccess: {
      backendBaseUrl: 'http://127.0.0.1:8787',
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

    // Gateway
    gatewayAutoStart: true,
    gatewayPort: 18789,
    gatewayToken: generateToken(),
    excelAddinBridgeToken: generateToken(),
    excelAddinPairingCode: generatePairingCode(),
    proxyEnabled: false,
    proxyServer: '',
    proxyHttpServer: '',
    proxyHttpsServer: '',
    proxyAllServer: '',
    proxyBypassRules: '<local>;localhost;127.0.0.1;::1',

    // Update
    updateChannel: 'stable',
    autoCheckUpdate: true,
    autoDownloadUpdate: false,
    skippedVersions: [],

    // UI State
    sidebarCollapsed: false,
    devModeUnlocked: false,

    // Presets
    selectedBundles: ['productivity', 'developer'],
    enabledSkills: [],
    disabledSkills: [],
  };
}

function buildExcelContextFromCompanion(
  excelCompanion: AppSettings['excelCompanion'],
): ExcelContextPayload | null {
  if (!excelCompanion.fileName || !excelCompanion.preview) {
    return null;
  }

  return {
    source: 'desktop-file',
    fileName: excelCompanion.fileName,
    workbookName: excelCompanion.fileName,
    sheetName: excelCompanion.preview.sheetName,
    importedAt: excelCompanion.importedAt,
    sourceType: excelCompanion.sourceType ?? null,
    totalRows: excelCompanion.preview.totalRows,
    totalColumns: excelCompanion.preview.totalColumns,
    columns: excelCompanion.preview.columns,
    previewRows: excelCompanion.preview.rows,
    selection: {
      kind: 'worksheet',
      name: excelCompanion.preview.sheetName,
      address: null,
      rowCount: excelCompanion.preview.totalRows,
      columnCount: excelCompanion.preview.totalColumns,
      seriesCount: null,
    },
  };
}

function normalizeResearchContext(
  value: unknown,
  excelCompanion: AppSettings['excelCompanion'],
): AppSettings['researchContext'] {
  const baseState: AppSettings['researchContext'] = {
    activeExcelContext: null,
    activeMaterialIds: [],
    lastHandoffAt: null,
  };
  if (!value || typeof value !== 'object') {
    return baseState;
  }

  const candidate = value as Record<string, unknown>;
  const legacyUseExcelContext = candidate.useExcelContext === true;

  return {
    activeExcelContext: candidate.activeExcelContext && typeof candidate.activeExcelContext === 'object'
      ? candidate.activeExcelContext as ExcelContextPayload
      : legacyUseExcelContext
        ? buildExcelContextFromCompanion(excelCompanion)
        : null,
    activeMaterialIds: Array.isArray(candidate.activeMaterialIds)
      ? candidate.activeMaterialIds.filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
      : [],
    lastHandoffAt: typeof candidate.lastHandoffAt === 'string' ? candidate.lastHandoffAt : null,
  };
}

/**
 * Get the settings store instance (lazy initialization)
 */
async function getSettingsStore() {
  if (!settingsStoreInstance) {
    const Store = (await import('electron-store')).default;
    settingsStoreInstance = new Store<AppSettings>({
      name: 'settings',
      defaults: createDefaultSettings(),
    });
  }
  return settingsStoreInstance;
}

/**
 * Get a setting value
 */
export async function getSetting<K extends keyof AppSettings>(key: K): Promise<AppSettings[K]> {
  const store = await getSettingsStore();
  const value = store.get(key);
  if (key === 'workbenchMode') {
    const legacyValue = store.get('workspacePersona' as keyof AppSettings) as unknown;
    return normalizeWorkbenchMode((value as string | undefined) ?? (legacyValue as string | undefined)) as AppSettings[K];
  }
  if (key === 'excelCompanion') {
    return normalizeExcelCompanionState(value) as AppSettings[K];
  }
  if (key === 'researchContext') {
    const excelCompanion = normalizeExcelCompanionState(store.get('excelCompanion'));
    return normalizeResearchContext(value, excelCompanion) as AppSettings[K];
  }
  return value;
}

/**
 * Set a setting value
 */
export async function setSetting<K extends keyof AppSettings>(
  key: K,
  value: AppSettings[K]
): Promise<void> {
  const store = await getSettingsStore();
  store.set(key, value);
}

/**
 * Get all settings
 */
export async function getAllSettings(): Promise<AppSettings> {
  const store = await getSettingsStore();
  const raw = store.store as AppSettings & { workspacePersona?: string };
  const excelCompanion = normalizeExcelCompanionState(raw.excelCompanion);
  return {
    ...raw,
    workbenchMode: normalizeWorkbenchMode(raw.workbenchMode ?? raw.workspacePersona),
    excelCompanion,
    researchContext: normalizeResearchContext(raw.researchContext, excelCompanion),
  };
}

/**
 * Reset settings to defaults
 */
export async function resetSettings(): Promise<void> {
  const store = await getSettingsStore();
  store.clear();
}

/**
 * Export settings to JSON
 */
export async function exportSettings(): Promise<string> {
  const store = await getSettingsStore();
  return JSON.stringify(store.store, null, 2);
}

/**
 * Import settings from JSON
 */
export async function importSettings(json: string): Promise<void> {
  try {
    const settings = JSON.parse(json);
    const store = await getSettingsStore();
    store.set(settings);
  } catch {
    throw new Error('Invalid settings JSON');
  }
}
