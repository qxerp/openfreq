export type ExcelContextSource = 'desktop-file' | 'excel-addin';

export type ExcelSelectionKind = 'range' | 'table' | 'chart' | 'worksheet';

export type ExcelContextCell = string | number | boolean | null;

export type ExcelWorkbookSourceType = 'xlsx' | 'xls' | 'csv' | 'live-workbook' | null;

export interface ExcelSelectionSummary {
  kind: ExcelSelectionKind;
  name: string | null;
  address: string | null;
  rowCount: number | null;
  columnCount: number | null;
  seriesCount: number | null;
}

export interface ExcelContextPayload {
  source: ExcelContextSource;
  fileName: string | null;
  workbookName: string;
  sheetName: string;
  importedAt: string | null;
  sourceType: ExcelWorkbookSourceType;
  totalRows: number;
  totalColumns: number;
  columns: string[];
  previewRows: ExcelContextCell[][];
  selection: ExcelSelectionSummary | null;
}
