import * as XLSX from 'xlsx';
import { describe, expect, it } from 'vitest';
import {
  createEmptyExcelCompanionState,
  normalizeExcelCompanionState,
  parseExcelCompanionFile,
} from '@electron/utils/excel-companion';

function createWorkbookBuffer(bookType: XLSX.BookType): Buffer {
  const workbook = XLSX.utils.book_new();
  const worksheet = XLSX.utils.aoa_to_sheet([
    ['Symbol', 'Price', 'Volume'],
    ['CU', 71230, 120],
    ['AL', 19870, 88],
  ]);
  XLSX.utils.book_append_sheet(workbook, worksheet, 'Quotes');
  return XLSX.write(workbook, { type: 'buffer', bookType }) as Buffer;
}

describe('excel companion parser', () => {
  it('creates an empty idle session by default', () => {
    expect(createEmptyExcelCompanionState()).toEqual({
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
    });
  });

  it('normalizes the legacy placeholder session shape', () => {
    expect(normalizeExcelCompanionState({
      selectedFileName: 'legacy.xlsx',
      selectedAt: '2026-04-09T00:00:00.000Z',
      lastAction: 'launch',
    })).toMatchObject({
      status: 'idle',
      fileName: 'legacy.xlsx',
      importedAt: '2026-04-09T00:00:00.000Z',
      lastAction: 'handoff-chat',
    });
  });

  it('parses xlsx workbooks into a preview session', () => {
    const result = parseExcelCompanionFile('quotes.xlsx', createWorkbookBuffer('xlsx'), '2026-04-09T00:00:00.000Z');

    expect(result.status).toBe('ready');
    expect(result.sourceType).toBe('xlsx');
    expect(result.fileName).toBe('quotes.xlsx');
    expect(result.sheets).toEqual([
      {
        name: 'Quotes',
        rowCount: 2,
        columnCount: 3,
      },
    ]);
    expect(result.selectedSheetName).toBe('Quotes');
    expect(result.analysisScope).toBe('worksheet');
    expect(result.rangeStartRow).toBe(1);
    expect(result.rangeEndRow).toBe(2);
    expect(result.previews).toHaveLength(1);
    expect(result.preview?.columns).toEqual(['Symbol', 'Price', 'Volume']);
    expect(result.preview?.rows[0]).toEqual(['CU', 71230, 120]);
  });

  it('parses xls workbooks into a preview session', () => {
    const result = parseExcelCompanionFile('quotes.xls', createWorkbookBuffer('xls'));

    expect(result.status).toBe('ready');
    expect(result.sourceType).toBe('xls');
    expect(result.preview?.sheetName).toBe('Quotes');
  });

  it('parses csv files into a preview session', () => {
    const csvBuffer = Buffer.from('Symbol,Price,Volume\nRB,3550,9\nHC,3688,11\n', 'utf8');
    const result = parseExcelCompanionFile('futures.csv', csvBuffer);

    expect(result.status).toBe('ready');
    expect(result.sourceType).toBe('csv');
    expect(result.preview?.columns).toEqual(['Symbol', 'Price', 'Volume']);
    expect(result.preview?.rows[1]).toEqual(['HC', 3688, 11]);
  });

  it('limits preview rows and columns for large sheets', () => {
    const header = Array.from({ length: 16 }, (_, index) => `Column ${index + 1}`);
    const rows = Array.from({ length: 30 }, (_, rowIndex) => (
      Array.from({ length: 16 }, (_, columnIndex) => `${rowIndex + 1}-${columnIndex + 1}`)
    ));
    const workbook = XLSX.utils.book_new();
    const worksheet = XLSX.utils.aoa_to_sheet([header, ...rows]);
    XLSX.utils.book_append_sheet(workbook, worksheet, 'Large');

    const result = parseExcelCompanionFile(
      'large.xlsx',
      XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
    );

    expect(result.preview?.columns).toHaveLength(12);
    expect(result.preview?.rows).toHaveLength(20);
    expect(result.preview?.truncated).toBe(true);
  });

  it('stores previews for each non-empty sheet and selects the first previewable sheet', () => {
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ['Symbol', 'Price'],
      ['CU', 71230],
    ]), 'Quotes');
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.aoa_to_sheet([
      ['Date', 'Close'],
      ['2026-04-10', 8123],
    ]), 'Daily');

    const result = parseExcelCompanionFile(
      'multi.xlsx',
      XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' }) as Buffer,
    );

    expect(result.selectedSheetName).toBe('Quotes');
    expect(result.previews.map((entry) => entry.sheetName)).toEqual(['Quotes', 'Daily']);
    expect(result.preview?.sheetName).toBe('Quotes');
  });

  it('normalizes persisted multi-sheet state and keeps the selected preview active', () => {
    const result = normalizeExcelCompanionState({
      status: 'ready',
      fileName: 'multi.xlsx',
      importedAt: '2026-04-09T00:00:00.000Z',
      sourceType: 'xlsx',
      lastAction: 'import',
      selectedSheetName: 'Daily',
      analysisScope: 'range',
      rangeStartRow: 1,
      rangeEndRow: 1,
      sheets: [
        { name: 'Quotes', rowCount: 1, columnCount: 2 },
        { name: 'Daily', rowCount: 1, columnCount: 2 },
      ],
      previews: [
        {
          sheetName: 'Quotes',
          totalRows: 1,
          totalColumns: 2,
          columns: ['Symbol', 'Price'],
          rows: [['CU', 71230]],
          truncated: false,
        },
        {
          sheetName: 'Daily',
          totalRows: 1,
          totalColumns: 2,
          columns: ['Date', 'Close'],
          rows: [['2026-04-10', 8123]],
          truncated: false,
        },
      ],
    });

    expect(result.selectedSheetName).toBe('Daily');
    expect(result.analysisScope).toBe('range');
    expect(result.rangeStartRow).toBe(1);
    expect(result.rangeEndRow).toBe(1);
    expect(result.preview?.sheetName).toBe('Daily');
    expect(result.previews).toHaveLength(2);
  });

  it('rejects unsupported file extensions', () => {
    expect(() => parseExcelCompanionFile('notes.txt', Buffer.from('test', 'utf8'))).toThrow(
      '仅支持导入 .xlsx、.xls 或 .csv 文件。',
    );
  });
});
