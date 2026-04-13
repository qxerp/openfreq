import type { GatewayStatus } from './gateway';
import type { LearningMaterial } from '@/lib/host-api';
import type { WorkbenchMode } from '@/lib/workspace-persona';
import type { ExcelContextPayload } from '../../shared/excel-context';

export type ExcelCompanionStatus = 'idle' | 'ready' | 'error';
export type ExcelCompanionSourceType = 'xlsx' | 'xls' | 'csv' | null;
export type ExcelCompanionAction = 'import' | 'clear' | 'handoff-workbench' | 'handoff-chat' | null;
export type ExcelPreviewCell = string | number | boolean | null;
export type ExcelCompanionAnalysisScope = 'worksheet' | 'range';

export interface ExcelSheetSummary {
  name: string;
  rowCount: number;
  columnCount: number;
}

export interface ExcelPreviewTable {
  sheetName: string;
  totalRows: number;
  totalColumns: number;
  columns: string[];
  rows: ExcelPreviewCell[][];
  truncated: boolean;
}

export type ExcelChatContext = ExcelContextPayload;

export interface ExcelCompanionState {
  status: ExcelCompanionStatus;
  fileName: string | null;
  importedAt: string | null;
  sourceType: ExcelCompanionSourceType;
  lastAction: ExcelCompanionAction;
  selectedSheetName: string | null;
  analysisScope: ExcelCompanionAnalysisScope;
  rangeStartRow: number | null;
  rangeEndRow: number | null;
  sheets: ExcelSheetSummary[];
  previews: ExcelPreviewTable[];
  preview: ExcelPreviewTable | null;
  errorMessage: string | null;
}

export interface EnterpriseAccessState {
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
  connectors: EnterpriseConnectorState[];
  auditEvents: EnterpriseAuditEvent[];
}

export interface EnterpriseConnectorState {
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
}

export interface EnterpriseAuditEvent {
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
}

export interface EnterpriseConnectorMockResult {
  service: EnterpriseConnectorState['service'];
  generatedAt: string;
  summary: string;
  payload: Record<string, unknown>;
}

export interface EnterpriseConnectorTestResult {
  service: EnterpriseConnectorState['service'];
  transportMode: EnterpriseConnectorState['transportMode'];
  requestUrl: string | null;
  reachable: boolean;
  authenticated: boolean | null;
  checkedAt: string;
  detail: string;
  suggestions: string[];
  stages: EnterpriseConnectorTestStage[];
}

export interface EnterpriseConnectorTestStage {
  key: 'network' | 'auth' | 'payload';
  label: string;
  status: 'success' | 'error' | 'warning';
  detail: string;
}

export interface ResearchContextState {
  activeExcelContext: ExcelChatContext | null;
  activeMaterialIds: string[];
  activeMaterials: LearningMaterial[];
  lastHandoffAt: string | null;
}

export interface WorkbenchRuntimePayload {
  mode: WorkbenchMode;
  gateway: GatewayStatus;
  desktopBridge: {
    hostApiBaseUrl: string;
    excelAddinBridgeToken: string;
    pairingCode: string;
  };
  excelCompanion: ExcelCompanionState;
  learningMaterials: LearningMaterial[];
  researchContext: ResearchContextState;
  enterpriseAccess: EnterpriseAccessState;
  device: {
    deviceId: string;
  };
}
