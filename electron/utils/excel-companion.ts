import path from 'node:path';
import * as XLSX from 'xlsx';
import type {
  ExcelCompanionSourceType,
  ExcelCompanionState,
  ExcelPreviewCell,
  ExcelSheetSummary,
} from '../../src/types/workbench';

const MAX_PREVIEW_COLUMNS = 12;
const MAX_PREVIEW_ROWS = 20;
const MAX_CELL_TEXT_LENGTH = 120;

type RawMatrixRow = Array<string | number | boolean | Date | null | undefined>;

function trimCellText(value: string): string {
  if (value.length <= MAX_CELL_TEXT_LENGTH) {
    return value;
  }
  return `${value.slice(0, MAX_CELL_TEXT_LENGTH - 1)}…`;
}

function normalizeCellValue(value: RawMatrixRow[number]): ExcelPreviewCell {
  if (value == null || value === '') {
    return null;
  }
  if (value instanceof Date) {
    return value.toISOString();
  }
  if (typeof value === 'number' || typeof value === 'boolean') {
    return value;
  }
  return trimCellText(String(value));
}

function isBlankRow(row: RawMatrixRow): boolean {
  return row.every((cell) => {
    if (cell == null) {
      return true;
    }
    return String(cell).trim().length === 0;
  });
}

function normalizeColumnName(value: RawMatrixRow[number], index: number): string {
  if (value == null) {
    return `Column ${index + 1}`;
  }
  const label = String(value).trim();
  return label || `Column ${index + 1}`;
}

function inferSourceType(fileName: string): ExcelCompanionSourceType {
  const extension = path.extname(fileName).toLowerCase();
  if (extension === '.xlsx') {
    return 'xlsx';
  }
  if (extension === '.xls') {
    return 'xls';
  }
  if (extension === '.csv') {
    return 'csv';
  }
  return null;
}

function summarizeSheet(name: string, rows: RawMatrixRow[]): ExcelSheetSummary {
  const nonEmptyRows = rows.filter((row) => !isBlankRow(row));
  const headerRow = nonEmptyRows[0] ?? [];
  const dataRows = nonEmptyRows.slice(1);
  const columnCount = Math.max(
    headerRow.length,
    ...dataRows.map((row) => row.length),
    0,
  );

  return {
    name,
    rowCount: Math.max(dataRows.length, 0),
    columnCount,
  };
}

function readSheetRows(workbook: XLSX.WorkBook, sheetName: string): RawMatrixRow[] {
  const sheet = workbook.Sheets[sheetName];
  if (!sheet) {
    return [];
  }

  return XLSX.utils.sheet_to_json<RawMatrixRow>(sheet, {
    header: 1,
    raw: true,
    defval: null,
    blankrows: false,
  });
}

function buildPreview(rows: RawMatrixRow[], sheetName: string): ExcelCompanionState['preview'] {
  const nonEmptyRows = rows.filter((row) => !isBlankRow(row));
  if (nonEmptyRows.length === 0) {
    return null;
  }

  const headerRow = nonEmptyRows[0] ?? [];
  const dataRows = nonEmptyRows.slice(1);
  const totalColumns = Math.max(
    headerRow.length,
    ...dataRows.map((row) => row.length),
    0,
  );

  if (totalColumns === 0) {
    return null;
  }

  const previewColumns = Array.from(
    { length: Math.min(totalColumns, MAX_PREVIEW_COLUMNS) },
    (_, index) => normalizeColumnName(headerRow[index], index),
  );

  const previewRows = dataRows
    .slice(0, MAX_PREVIEW_ROWS)
    .map((row) => previewColumns.map((_, index) => normalizeCellValue(row[index])));

  return {
    sheetName,
    totalRows: Math.max(dataRows.length, 0),
    totalColumns,
    columns: previewColumns,
    rows: previewRows,
    truncated: dataRows.length > MAX_PREVIEW_ROWS || totalColumns > MAX_PREVIEW_COLUMNS,
  };
}

export function createEmptyExcelCompanionState(): ExcelCompanionState {
  return {
    status: 'idle',
    fileName: null,
    importedAt: null,
    sourceType: null,
    lastAction: null,
    selectedSheetName: null,
    analysisScope: 'worksheet',
    rangeStartRow: null,
    rangeEndRow: null,
    sheets: [],
    previews: [],
    preview: null,
    errorMessage: null,
  };
}

export function normalizeExcelCompanionState(value: unknown): ExcelCompanionState {
  const baseState = createEmptyExcelCompanionState();
  if (!value || typeof value !== 'object') {
    return baseState;
  }

  const candidate = value as Record<string, unknown>;
  const preview = candidate.preview;
  const previews = Array.isArray(candidate.previews) ? candidate.previews : [];
  const sheets = Array.isArray(candidate.sheets) ? candidate.sheets : [];
  const hasLegacyFields = typeof candidate.selectedFileName === 'string' || typeof candidate.selectedAt === 'string';

  const normalizePreview = (value: unknown): ExcelCompanionState['preview'] => (
    value && typeof value === 'object'
      ? {
        sheetName: typeof (value as Record<string, unknown>).sheetName === 'string'
          ? String((value as Record<string, unknown>).sheetName)
          : 'Sheet1',
        totalRows: typeof (value as Record<string, unknown>).totalRows === 'number'
          ? Number((value as Record<string, unknown>).totalRows)
          : 0,
        totalColumns: typeof (value as Record<string, unknown>).totalColumns === 'number'
          ? Number((value as Record<string, unknown>).totalColumns)
          : 0,
        columns: Array.isArray((value as Record<string, unknown>).columns)
          ? ((value as Record<string, unknown>).columns as unknown[]).map((column, index) => (
            typeof column === 'string' && column ? column : `Column ${index + 1}`
          ))
          : [],
        rows: Array.isArray((value as Record<string, unknown>).rows)
          ? ((value as Record<string, unknown>).rows as unknown[]).map((row) => (
            Array.isArray(row)
              ? row.map((cell) => (
                typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean' || cell == null
                  ? cell
                  : String(cell)
              ))
              : []
          ))
          : [],
        truncated: Boolean((value as Record<string, unknown>).truncated),
      }
      : null
  );

  const normalizedPreviews = previews
    .map((entry) => normalizePreview(entry))
    .filter((entry): entry is NonNullable<ExcelCompanionState['preview']> => entry !== null);
  const normalizedPreview = normalizePreview(preview);
  const selectedSheetName = typeof candidate.selectedSheetName === 'string' && candidate.selectedSheetName.trim().length > 0
    ? candidate.selectedSheetName.trim()
    : normalizedPreview?.sheetName ?? normalizedPreviews[0]?.sheetName ?? null;
  const activePreview = normalizedPreviews.find((entry) => entry.sheetName === selectedSheetName)
    ?? normalizedPreview
    ?? normalizedPreviews[0]
    ?? null;
  const maxPreviewRows = activePreview?.rows.length ?? 0;
  const rangeStartRow = typeof candidate.rangeStartRow === 'number'
    ? Math.max(1, Math.min(candidate.rangeStartRow, Math.max(maxPreviewRows, 1)))
    : maxPreviewRows > 0 ? 1 : null;
  const rangeEndRow = typeof candidate.rangeEndRow === 'number'
    ? Math.max(rangeStartRow ?? 1, Math.min(candidate.rangeEndRow, Math.max(maxPreviewRows, 1)))
    : maxPreviewRows > 0 ? maxPreviewRows : null;

  return {
    status: candidate.status === 'ready' || candidate.status === 'error' ? candidate.status : 'idle',
    fileName: typeof candidate.fileName === 'string'
      ? candidate.fileName
      : typeof candidate.selectedFileName === 'string'
        ? candidate.selectedFileName
        : null,
    importedAt: typeof candidate.importedAt === 'string'
      ? candidate.importedAt
      : typeof candidate.selectedAt === 'string'
        ? candidate.selectedAt
        : null,
    sourceType: candidate.sourceType === 'xlsx' || candidate.sourceType === 'xls' || candidate.sourceType === 'csv'
      ? candidate.sourceType
      : null,
    lastAction: candidate.lastAction === 'import'
      || candidate.lastAction === 'clear'
      || candidate.lastAction === 'handoff-workbench'
      || candidate.lastAction === 'handoff-chat'
      ? candidate.lastAction
      : candidate.lastAction === 'launch'
        ? 'handoff-chat'
        : null,
    selectedSheetName,
    analysisScope: candidate.analysisScope === 'range' ? 'range' : 'worksheet',
    rangeStartRow,
    rangeEndRow,
    sheets: sheets
      .filter((sheet): sheet is Record<string, unknown> => !!sheet && typeof sheet === 'object')
      .map((sheet) => ({
        name: typeof sheet.name === 'string' ? sheet.name : 'Sheet',
        rowCount: typeof sheet.rowCount === 'number' ? sheet.rowCount : 0,
        columnCount: typeof sheet.columnCount === 'number' ? sheet.columnCount : 0,
      })),
    previews: normalizedPreviews,
    preview: activePreview,
    errorMessage: typeof candidate.errorMessage === 'string' ? candidate.errorMessage : null,
    ...(hasLegacyFields ? { status: 'idle' as const } : {}),
  };
}

export function markExcelCompanionAction(
  state: ExcelCompanionState,
  action: ExcelCompanionState['lastAction'],
): ExcelCompanionState {
  return {
    ...state,
    lastAction: action,
  };
}

export function parseExcelCompanionFile(
  fileName: string,
  buffer: Buffer,
  importedAt = new Date().toISOString(),
): ExcelCompanionState {
  const sourceType = inferSourceType(fileName);
  if (!sourceType) {
    throw new Error('仅支持导入 .xlsx、.xls 或 .csv 文件。');
  }

  let workbook: XLSX.WorkBook;
  try {
    workbook = XLSX.read(buffer, {
      type: 'buffer',
      dense: true,
      cellDates: true,
    });
  } catch {
    throw new Error('无法解析当前文件，请确认文件未损坏且格式正确。');
  }

  const sheetNames = workbook.SheetNames ?? [];
  if (sheetNames.length === 0) {
    throw new Error('文件中没有可预览的工作表。');
  }

  const sheetRows = sheetNames.map((sheetName) => ({
    name: sheetName,
    rows: readSheetRows(workbook, sheetName),
  }));

  const summaries = sheetRows.map(({ name, rows }) => summarizeSheet(name, rows));
  const previews = sheetRows
    .map(({ name, rows }) => buildPreview(rows, name))
    .filter((entry): entry is NonNullable<ExcelCompanionState['preview']> => entry !== null);
  const preview = previews[0] ?? null;

  if (!preview) {
    throw new Error('文件中没有可预览的数据。');
  }

  return {
    status: 'ready',
    fileName,
    importedAt,
    sourceType,
    lastAction: 'import',
    selectedSheetName: preview.sheetName,
    analysisScope: 'worksheet',
    rangeStartRow: 1,
    rangeEndRow: preview.rows.length,
    sheets: summaries,
    previews,
    preview,
    errorMessage: null,
  };
}

export function createExcelCompanionErrorState(
  fileName: string,
  importedAt: string,
  errorMessage: string,
): ExcelCompanionState {
  return {
    status: 'error',
    fileName,
    importedAt,
    sourceType: inferSourceType(fileName),
    lastAction: 'import',
    selectedSheetName: null,
    analysisScope: 'worksheet',
    rangeStartRow: null,
    rangeEndRow: null,
    sheets: [],
    previews: [],
    preview: null,
    errorMessage,
  };
}
