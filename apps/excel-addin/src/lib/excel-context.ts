import type { ExcelContextPayload, ExcelSelectionSummary } from '../../../../shared/excel-context';

function normalizeCell(cell: Excel.RangeValue): string | number | boolean | null {
  if (cell == null || cell === '') {
    return null;
  }
  if (typeof cell === 'string' || typeof cell === 'number' || typeof cell === 'boolean') {
    return cell;
  }
  return String(cell);
}

function detectColumns(values: Excel.RangeValue[][]): string[] {
  const headerRow = values[0] ?? [];
  return headerRow.map((value, index) => {
    if (value == null || String(value).trim() === '') {
      return `Column ${index + 1}`;
    }
    return String(value);
  });
}

async function loadSelectedRange(): Promise<{
  address: string;
  rowCount: number;
  columnCount: number;
  values: Array<Array<string | number | boolean | null>>;
}> {
  return await Excel.run(async (context) => {
    const range = context.workbook.getSelectedRange();
    range.load('address,rowCount,columnCount,values');
    await context.sync();
    return {
      address: range.address,
      rowCount: range.rowCount,
      columnCount: range.columnCount,
      values: range.values.map((row) => row.map((cell) => normalizeCell(cell))),
    };
  });
}

async function loadWorkbookSelection(): Promise<{
  workbookName: string;
  worksheetName: string;
  selection: ExcelSelectionSummary;
  columns: string[];
  previewRows: Array<Array<string | number | boolean | null>>;
  totalRows: number;
  totalColumns: number;
  tables: Array<{ name: string; address: string; rowCount: number; columnCount: number }>;
  charts: Array<{ name: string; seriesCount: number }>;
}> {
  return await Excel.run(async (context) => {
    const workbook = context.workbook;
    const worksheet = workbook.worksheets.getActiveWorksheet();
    const selectedRange = workbook.getSelectedRange();
    const tables = worksheet.tables;
    const charts = worksheet.charts;

    worksheet.load('name');
    selectedRange.load('address,rowCount,columnCount,values');
    tables.load('items/name');
    charts.load('items/name,title');
    await context.sync();

    const tableSummaries: Array<{ name: string; address: string; rowCount: number; columnCount: number }> = [];
    for (const table of tables.items) {
      const range = table.getRange();
      range.load('address,rowCount,columnCount');
      await context.sync();
      tableSummaries.push({
        name: table.name,
        address: range.address,
        rowCount: range.rowCount,
        columnCount: range.columnCount,
      });
    }

    const chartSummaries: Array<{ name: string; seriesCount: number }> = [];
    for (const chart of charts.items) {
      const series = chart.series.load('items');
      await context.sync();
      chartSummaries.push({
        name: chart.name,
        seriesCount: series.items.length,
      });
    }

    const previewRows = selectedRange.values
      .slice(1, 11)
      .map((row) => row.map((cell) => normalizeCell(cell)));

    return {
      workbookName: workbook.name || 'Workbook',
      worksheetName: worksheet.name,
      selection: {
        kind: 'range',
        name: worksheet.name,
        address: selectedRange.address,
        rowCount: selectedRange.rowCount,
        columnCount: selectedRange.columnCount,
        seriesCount: null,
      },
      columns: detectColumns(selectedRange.values),
      previewRows,
      totalRows: Math.max(selectedRange.rowCount - 1, 0),
      totalColumns: selectedRange.columnCount,
      tables: tableSummaries,
      charts: chartSummaries,
    };
  });
}

export interface ExcelWorkbookSnapshot {
  context: ExcelContextPayload;
  tables: Array<{ name: string; address: string; rowCount: number; columnCount: number }>;
  charts: Array<{ name: string; seriesCount: number }>;
}

export async function captureWorkbookContext(): Promise<ExcelWorkbookSnapshot> {
  const selectedRange = await loadSelectedRange();
  const workbookSnapshot = await loadWorkbookSelection();

  return {
    context: {
      source: 'excel-addin',
      fileName: null,
      workbookName: workbookSnapshot.workbookName,
      sheetName: workbookSnapshot.worksheetName,
      importedAt: new Date().toISOString(),
      sourceType: 'live-workbook',
      totalRows: workbookSnapshot.totalRows,
      totalColumns: workbookSnapshot.totalColumns,
      columns: workbookSnapshot.columns,
      previewRows: workbookSnapshot.previewRows,
      selection: {
        ...workbookSnapshot.selection,
        address: selectedRange.address,
        rowCount: selectedRange.rowCount,
        columnCount: selectedRange.columnCount,
      },
    },
    tables: workbookSnapshot.tables,
    charts: workbookSnapshot.charts,
  };
}
