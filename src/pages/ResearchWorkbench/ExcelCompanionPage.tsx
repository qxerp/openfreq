import { useEffect, useRef, useState } from 'react';
import { FileSpreadsheet, LoaderCircle, MessageSquareText, Rows3, Rows4, Trash2, Upload } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { hostApiFetch } from '@/lib/host-api';
import type { ExcelCompanionState, WorkbenchRuntimePayload } from '@/types/workbench';
import { toast } from 'sonner';
import type { ExcelContextPayload } from '../../../shared/excel-context';

function createEmptyState(): ExcelCompanionState {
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

async function readFileAsBase64(file: File): Promise<string> {
  return await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const raw = reader.result as string;
      const base64 = raw.split(',')[1] ?? raw;
      if (!base64) {
        reject(new Error('无法读取所选文件。'));
        return;
      }
      resolve(base64);
    };
    reader.onerror = () => reject(reader.error ?? new Error('文件读取失败。'));
    reader.readAsDataURL(file);
  });
}

function toExcelColumnLabel(columnIndex: number): string {
  let remaining = columnIndex + 1;
  let label = '';

  while (remaining > 0) {
    const remainder = (remaining - 1) % 26;
    label = String.fromCharCode(65 + remainder) + label;
    remaining = Math.floor((remaining - 1) / 26);
  }

  return label;
}

export function ResearchExcelCompanionPage() {
  const { t, i18n } = useTranslation('research');
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [state, setState] = useState<ExcelCompanionState>(createEmptyState);
  const [isImporting, setIsImporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    void hostApiFetch<WorkbenchRuntimePayload>('/api/workbench/runtime')
      .then((result) => {
        if (!cancelled) {
          setState(result.excelCompanion);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, []);

  const updateAction = async (action: NonNullable<ExcelCompanionState['lastAction']>, successMessage?: string) => {
    const result = await hostApiFetch<{ state: ExcelCompanionState }>('/api/workbench/excel-companion/action', {
      method: 'POST',
      body: JSON.stringify({ action }),
    });
    setState(result.state);
    if (successMessage) {
      toast.success(successMessage);
    }
  };

  const selectSheet = async (sheetName: string) => {
    const result = await hostApiFetch<{ state: ExcelCompanionState }>('/api/workbench/excel-companion/select-sheet', {
      method: 'POST',
      body: JSON.stringify({ sheetName }),
    });
    setState(result.state);
  };

  const updateSelectionScope = async (patch: Partial<Pick<ExcelCompanionState, 'analysisScope' | 'rangeStartRow' | 'rangeEndRow'>>) => {
    const result = await hostApiFetch<{ state: ExcelCompanionState }>('/api/workbench/excel-companion', {
      method: 'PUT',
      body: JSON.stringify(patch),
    });
    setState(result.state);
  };

  const clearSession = async () => {
    const result = await hostApiFetch<{ state: ExcelCompanionState }>('/api/workbench/excel-companion/clear', {
      method: 'POST',
    });
    setState(result.state);
    toast.success('已清空 Excel Companion 导入记录');
  };

  const persistResearchContext = async (payload: { activeExcelContext?: ExcelContextPayload | null; lastHandoffAt?: string | null }) => {
    await hostApiFetch('/api/workbench/context', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  };

  const buildDesktopExcelContext = (): ExcelContextPayload | null => {
    if (!state.fileName || !preview) {
      return null;
    }
    if (state.analysisScope === 'range') {
      const previewRowCount = preview.rows.length;
      const startRow = Math.min(Math.max(1, state.rangeStartRow ?? 1), Math.max(previewRowCount, 1));
      const endRow = Math.min(Math.max(startRow, state.rangeEndRow ?? startRow), Math.max(previewRowCount, 1));
      const selectedPreviewRows = preview.rows.slice(startRow - 1, endRow);
      const lastColumnLabel = toExcelColumnLabel(Math.max(preview.columns.length, 1) - 1);

      return {
        source: 'desktop-file',
        fileName: state.fileName,
        workbookName: state.fileName,
        sheetName: preview.sheetName,
        importedAt: state.importedAt,
        sourceType: state.sourceType ?? null,
        totalRows: selectedPreviewRows.length,
        totalColumns: preview.totalColumns,
        columns: preview.columns,
        previewRows: selectedPreviewRows,
        selection: {
          kind: 'range',
          name: `${preview.sheetName} rows ${startRow}-${endRow}`,
          address: `${preview.sheetName}!A${startRow + 1}:${lastColumnLabel}${endRow + 1}`,
          rowCount: selectedPreviewRows.length,
          columnCount: preview.totalColumns,
          seriesCount: null,
        },
      };
    }
    return {
      source: 'desktop-file',
      fileName: state.fileName,
      workbookName: state.fileName,
      sheetName: preview.sheetName,
      importedAt: state.importedAt,
      sourceType: state.sourceType ?? null,
      totalRows: preview.totalRows,
      totalColumns: preview.totalColumns,
      columns: preview.columns,
      previewRows: preview.rows,
      selection: {
        kind: 'worksheet',
        name: preview.sheetName,
        address: null,
        rowCount: preview.totalRows,
        columnCount: preview.totalColumns,
        seriesCount: null,
      },
    };
  };

  const importFile = async (file: File) => {
    setIsImporting(true);
    try {
      const base64 = await readFileAsBase64(file);
      const result = await hostApiFetch<{ state: ExcelCompanionState; success: boolean; error?: string }>(
        '/api/workbench/excel-companion/import',
        {
          method: 'POST',
          body: JSON.stringify({
            fileName: file.name,
            base64,
          }),
        },
      );
      setState(result.state);
      if (result.success && result.state.status === 'ready') {
        toast.success('已导入 Excel 预览');
        return;
      }
      toast.error(result.error || result.state.errorMessage || 'Excel 文件解析失败');
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'Excel 文件导入失败');
    } finally {
      setIsImporting(false);
    }
  };

  const preview = state.preview;
  const displayLocale = (i18n.resolvedLanguage || i18n.language).startsWith('ja')
    ? 'ja-JP'
    : (i18n.resolvedLanguage || i18n.language).startsWith('zh')
      ? 'zh-CN'
      : 'en-US';
  const previewRowCount = preview?.rows.length ?? 0;
  const normalizedRangeStart = Math.min(Math.max(1, state.rangeStartRow ?? 1), Math.max(previewRowCount, 1));
  const normalizedRangeEnd = Math.min(Math.max(normalizedRangeStart, state.rangeEndRow ?? normalizedRangeStart), Math.max(previewRowCount, 1));

  return (
    <div className="space-y-6" data-testid="research-excel-companion-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <div className="flex items-start justify-between gap-4">
          <div>
            <h1 className="text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{t('excel.title')}</h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              {t('excel.description')}
            </p>
          </div>
          <div className="rounded-2xl bg-emerald-50 p-3 text-emerald-700 dark:bg-slate-800 dark:text-emerald-300">
            <FileSpreadsheet className="h-5 w-5" />
          </div>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls,.csv"
          data-testid="research-excel-file-input"
          className="hidden"
          onChange={(event) => {
            const file = event.target.files?.[0];
            if (!file) return;
            void importFile(file);
            event.currentTarget.value = '';
          }}
        />

        <div className="mt-6 grid gap-4 xl:grid-cols-[1.4fr_0.6fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('excel.cards.latestImport')}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {state.fileName || t('excel.status.noFile')}
            </p>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {state.importedAt
                ? t('excel.labels.importedAt', { time: new Date(state.importedAt).toLocaleString(displayLocale) })
                : t('excel.status.supportedFiles')}
            </p>
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('excel.cards.currentStatus')}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {isImporting
                ? t('excel.actions.importing')
                : state.status === 'ready'
                  ? t('excel.status.ready')
                  : state.status === 'error'
                    ? t('excel.status.error')
                    : t('excel.status.idle')}
            </p>
            <p className="mt-3 text-sm text-slate-500 dark:text-slate-400">
              {state.errorMessage || (preview
                ? t('excel.labels.currentPreview', { sheet: preview.sheetName, rows: preview.totalRows })
                : t('excel.status.previewHint'))}
            </p>
          </article>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <Button
            type="button"
            className="rounded-full"
            data-testid="research-excel-import-button"
            disabled={isImporting}
            onClick={() => fileInputRef.current?.click()}
          >
            {isImporting ? <LoaderCircle className="mr-2 h-4 w-4 animate-spin" /> : <Upload className="mr-2 h-4 w-4" />}
            {isImporting ? t('excel.actions.importing') : t('excel.actions.chooseFile')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={!preview}
          data-testid="research-excel-open-workbench"
          onClick={() => {
              const activeExcelContext = buildDesktopExcelContext();
              if (!activeExcelContext) {
                return;
              }
              void persistResearchContext({ activeExcelContext });
              void updateAction('handoff-workbench', '已将当前数据集标记为工作台上下文');
            }}
          >
            <Rows3 className="mr-2 h-4 w-4" />
              {t('excel.actions.markWorkbench')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            disabled={!preview}
          data-testid="research-excel-open-chat"
          onClick={() => {
              const now = new Date().toISOString();
              const activeExcelContext = buildDesktopExcelContext();
              if (!activeExcelContext) {
                return;
              }
              void persistResearchContext({ activeExcelContext, lastHandoffAt: now });
              void updateAction('handoff-chat', '已把当前数据集作为后续分析入口');
              navigate('/chat?new=1&excel=1');
            }}
          >
            <MessageSquareText className="mr-2 h-4 w-4" />
              {t('excel.actions.startAnalysis')}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="rounded-full"
            data-testid="research-excel-clear-button"
            onClick={() => void clearSession()}
          >
            <Trash2 className="mr-2 h-4 w-4" />
              {t('excel.actions.clearImport')}
          </Button>
        </div>

        {preview ? (
          <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-400 dark:text-slate-500">分析范围</p>
                <p className="mt-2 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  可以分析整张工作表，或只把当前预览中的指定行区间作为分析范围交给工作台和 Chat。
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant={state.analysisScope === 'worksheet' ? 'secondary' : 'outline'}
                  className="rounded-full"
                  data-testid="research-excel-scope-worksheet"
                  onClick={() => void updateSelectionScope({
                    analysisScope: 'worksheet',
                    rangeStartRow: 1,
                    rangeEndRow: Math.max(previewRowCount, 1),
                  })}
                >
                  <Rows3 className="mr-2 h-4 w-4" />
                  整张工作表
                </Button>
                <Button
                  type="button"
                  variant={state.analysisScope === 'range' ? 'secondary' : 'outline'}
                  className="rounded-full"
                  data-testid="research-excel-scope-range"
                  onClick={() => void updateSelectionScope({
                    analysisScope: 'range',
                    rangeStartRow: normalizedRangeStart,
                    rangeEndRow: normalizedRangeEnd,
                  })}
                >
                  <Rows4 className="mr-2 h-4 w-4" />
                  预览区间
                </Button>
              </div>
            </div>

            {state.analysisScope === 'range' ? (
              <div className="mt-4 grid gap-3 md:grid-cols-[140px_140px_1fr]">
                <Input
                  type="number"
                  min={1}
                  max={Math.max(previewRowCount, 1)}
                  value={String(state.rangeStartRow ?? 1)}
                  data-testid="research-excel-range-start"
                  onChange={(event) => void updateSelectionScope({
                    analysisScope: 'range',
                    rangeStartRow: Number(event.target.value) || 1,
                    rangeEndRow: normalizedRangeEnd,
                  })}
                />
                <Input
                  type="number"
                  min={1}
                  max={Math.max(previewRowCount, 1)}
                  value={String(state.rangeEndRow ?? Math.max(previewRowCount, 1))}
                  data-testid="research-excel-range-end"
                  onChange={(event) => void updateSelectionScope({
                    analysisScope: 'range',
                    rangeStartRow: normalizedRangeStart,
                    rangeEndRow: Number(event.target.value) || 1,
                  })}
                />
                <div className="rounded-2xl border border-slate-200 bg-white/70 px-4 py-3 text-sm text-slate-600 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-300">
                  当前会把 <span className="font-semibold text-slate-900 dark:text-slate-100">
                    第 {normalizedRangeStart} 到 {normalizedRangeEnd} 行
                  </span> 的预览数据作为分析范围。
                </div>
              </div>
            ) : (
              <p className="mt-4 text-sm text-slate-500 dark:text-slate-400">
                当前会把整张工作表的摘要信息作为分析范围。
              </p>
            )}
          </div>
        ) : null}

        <div className="mt-6 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">工作表摘要</p>
            {state.sheets.length > 0 ? (
              <div className="mt-3 space-y-3" data-testid="research-excel-sheet-list">
                {state.sheets.map((sheet) => (
                  <div
                    key={sheet.name}
                    className="rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60"
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{sheet.name}</p>
                        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                          {sheet.rowCount} 行 / {sheet.columnCount} 列
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-2">
                        {preview?.sheetName === sheet.name ? (
                          <span className="rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-medium text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
                            当前预览
                          </span>
                        ) : null}
                        <Button
                          type="button"
                          variant={preview?.sheetName === sheet.name ? 'secondary' : 'outline'}
                          size="sm"
                          className="rounded-full"
                          data-testid={`research-excel-sheet-select-${sheet.name}`}
                          disabled={preview?.sheetName === sheet.name}
                          onClick={() => void selectSheet(sheet.name)}
                        >
                          {preview?.sheetName === sheet.name ? '已选中' : '查看预览'}
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-7 text-slate-500 dark:text-slate-400">
                导入后会显示工作表名、行列数量和当前预览位置。
              </p>
            )}
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center justify-between gap-3">
              <div>
                <p className="text-sm text-slate-400 dark:text-slate-500">样例预览</p>
                <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
                  {preview
                    ? `${preview.sheetName} / ${preview.totalRows} 行 / ${preview.totalColumns} 列`
                    : '还没有可显示的结构化预览。'}
                </p>
              </div>
            </div>

            {preview ? (
              <div className="mt-4 overflow-x-auto" data-testid="research-excel-preview-table">
                <table className="min-w-full border-separate border-spacing-0 overflow-hidden rounded-2xl">
                  <thead>
                    <tr>
                      {preview.columns.map((column) => (
                        <th
                          key={column}
                          className="border-b border-slate-200 bg-slate-100 px-3 py-2 text-left text-xs font-semibold text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                        >
                          {column}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {preview.rows.map((row, rowIndex) => (
                      <tr key={`${preview.sheetName}-${rowIndex}`}>
                        {row.map((cell, cellIndex) => (
                          <td
                            key={`${preview.sheetName}-${rowIndex}-${cellIndex}`}
                            className="border-b border-slate-200/80 px-3 py-2 text-sm text-slate-700 dark:border-slate-800 dark:text-slate-200"
                          >
                            {cell == null ? '—' : String(cell)}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
                {preview.truncated ? (
                  <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    预览已裁剪为前 20 行、前 12 列，完整数据保留在本地文件中。
                  </p>
                ) : null}
              </div>
            ) : (
              <p className="mt-4 text-sm leading-7 text-slate-500 dark:text-slate-400">
                选择本地文件后，这里会展示列名和样例数据，用于确认结构是否正确。
              </p>
            )}
          </article>
        </div>
      </section>
    </div>
  );
}
