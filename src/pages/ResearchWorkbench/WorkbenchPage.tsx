import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { hostApiFetch, uploadLearningMaterial, type LearningMaterial } from '@/lib/host-api';
import type { WorkbenchRuntimePayload } from '@/types/workbench';
import type { ExcelContextPayload } from '../../../shared/excel-context';

function toDisplayLocale(language: string): string {
  if (language.startsWith('ja')) return 'ja-JP';
  if (language.startsWith('zh')) return 'zh-CN';
  return 'en-US';
}

export function ResearchWorkbenchPage() {
  const { t, i18n } = useTranslation(['research']);
  const navigate = useNavigate();
  const materialsInputRef = useRef<HTMLInputElement>(null);
  const [runtime, setRuntime] = useState<WorkbenchRuntimePayload | null>(null);
  const [backendHealth, setBackendHealth] = useState<{
    reachable: boolean;
    detail: string;
    checkedAt: string | null;
  }>({
    reachable: false,
    detail: 'Pending',
    checkedAt: null,
  });
  const [bridgeAdvancedOpen, setBridgeAdvancedOpen] = useState(false);
  const [isUploadingMaterials, setIsUploadingMaterials] = useState(false);
  const [removingMaterialId, setRemovingMaterialId] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    void hostApiFetch<WorkbenchRuntimePayload>('/api/workbench/runtime')
      .then((result) => {
        if (!cancelled) {
          setRuntime(result);
        }
      })
      .catch(() => {});
    void hostApiFetch<{
      result: {
        status: string;
        service: string;
        time: string;
      };
    }>('/api/workbench/enterprise-access/health')
      .then((result) => {
        if (!cancelled) {
          setBackendHealth({
            reachable: true,
            detail: `${result.result.service} · ${result.result.status}`,
            checkedAt: result.result.time,
          });
        }
      })
      .catch((error) => {
        if (!cancelled) {
          setBackendHealth({
            reachable: false,
            detail: error instanceof Error ? error.message : 'unreachable',
            checkedAt: new Date().toISOString(),
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const displayLocale = toDisplayLocale(i18n.resolvedLanguage || i18n.language);
  const modeKey = runtime?.mode || 'personal';
  const summary = {
    title: t(`research:mode.${modeKey}.title`),
    description: t(`research:mode.${modeKey}.description`),
    badge: t(`research:mode.${modeKey}.badge`),
  };
  const excelSession = runtime?.excelCompanion;
  const excelPreview = excelSession?.preview;
  const researchContext = runtime?.researchContext;
  const bridgeConfigJson = runtime
    ? JSON.stringify(runtime.desktopBridge, null, 2)
    : '';

  const refreshRuntime = async () => {
    const result = await hostApiFetch<WorkbenchRuntimePayload>('/api/workbench/runtime');
    setRuntime(result);
  };

  const refreshBackendHealth = async () => {
    try {
      const result = await hostApiFetch<{
        result: {
          status: string;
          service: string;
          time: string;
        };
      }>('/api/workbench/enterprise-access/health');
      setBackendHealth({
        reachable: true,
        detail: `${result.result.service} · ${result.result.status}`,
        checkedAt: result.result.time,
      });
    } catch (error) {
      setBackendHealth({
        reachable: false,
        detail: error instanceof Error ? error.message : 'unreachable',
        checkedAt: new Date().toISOString(),
      });
    }
  };

  const updateResearchContext = async (payload: {
    activeExcelContext?: ExcelContextPayload | null;
    activeMaterialIds?: string[];
    lastHandoffAt?: string | null;
  }) => {
    await hostApiFetch('/api/workbench/context', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
    await refreshRuntime();
  };

  const clearResearchContext = async () => {
    await hostApiFetch('/api/workbench/context/clear', {
      method: 'POST',
    });
    await refreshRuntime();
  };

  const handleMaterialUpload = async (files: FileList | null) => {
    if (!files?.length) {
      return;
    }

    setIsUploadingMaterials(true);
    try {
      const selectedFiles = Array.from(files);
      for (const file of selectedFiles) {
        await uploadLearningMaterial(file);
      }
      await refreshRuntime();
    } finally {
      setIsUploadingMaterials(false);
      if (materialsInputRef.current) {
        materialsInputRef.current.value = '';
      }
    }
  };

  const removeLearningMaterial = async (material: LearningMaterial) => {
    setRemovingMaterialId(material.id);
    try {
      await hostApiFetch(`/api/learning-materials/${material.id}`, {
        method: 'DELETE',
      });

      const nextActiveMaterialIds = (researchContext?.activeMaterialIds ?? []).filter((id) => id !== material.id);
      await hostApiFetch('/api/workbench/context', {
        method: 'PUT',
        body: JSON.stringify({
          activeMaterialIds: nextActiveMaterialIds,
        }),
      });
      await refreshRuntime();
    } finally {
      setRemovingMaterialId(null);
    }
  };

  return (
    <div className="space-y-6" data-testid="research-workbench-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <input
          ref={materialsInputRef}
          type="file"
          multiple
          accept=".txt,.md,.csv,.json,.xml,.html,.css,.js,.ts,.py,.pdf,.doc,.docx,.xlsx,.xls"
          data-testid="research-material-upload-input"
          className="hidden"
          onChange={(event) => {
            void handleMaterialUpload(event.target.files);
          }}
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-sm font-medium uppercase tracking-[0.25em] text-slate-400 dark:text-slate-500">
              {t('research:workbench.eyebrow')}
            </p>
            <h1 className="mt-3 text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              {t('research:workbench.title')}
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              {t('research:workbench.description')}
            </p>
          </div>
          <Badge className="rounded-full border-orange-200 bg-orange-50 px-4 py-1 text-orange-800 shadow-none dark:border-slate-700 dark:bg-slate-800 dark:text-orange-200">
            {summary.badge}
          </Badge>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-4">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.currentMode')}</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{summary.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{summary.description}</p>
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.phaseScope')}</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {t('research:workbench.cards.phaseScopeDescription')}
            </p>
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.localRuntime')}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {runtime?.gateway.state || t('research:workbench.status.loading')}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {t('research:workbench.cards.gatewayPort', { port: runtime?.gateway.port ?? 18789 })}
            </p>
          </article>
          <article
            className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60"
            data-testid="workbench-backend-health-card"
          >
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:enterprise.cards.backendHealth')}</p>
                <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {backendHealth.reachable
                    ? t('research:enterprise.fields.reachable')
                    : t('research:enterprise.fields.unreachable')}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="rounded-full"
                onClick={() => void refreshBackendHealth()}
                data-testid="workbench-backend-health-refresh"
              >
                {t('research:enterprise.actions.refreshHealth')}
              </Button>
            </div>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{backendHealth.detail}</p>
            <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
              {t('research:enterprise.labels.healthCheckedAt', {
                time: backendHealth.checkedAt
                  ? new Date(backendHealth.checkedAt).toLocaleString(displayLocale)
                  : t('research:enterprise.fields.timeMissing'),
              })}
            </p>
          </article>
        </div>

        <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
          <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.nextActions')}</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/chat?new=1')}>
              {t('research:workbench.actions.startChat')}
            </Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/excel-companion')}>
              {t('research:workbench.actions.openExcel')}
            </Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/enterprise-access')}>
              {t('research:workbench.actions.openEnterprise')}
            </Button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.recentExcelContext')}</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {excelSession?.fileName || t('research:workbench.status.noDataset')}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {excelSession?.importedAt
                ? t('research:workbench.labels.importedAt', { time: new Date(excelSession.importedAt).toLocaleString(displayLocale) })
                : t('research:workbench.status.noExcelContextDescription')}
            </p>
            {excelSession?.lastAction ? (
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                {t(`research:workbench.excelActions.${excelSession.lastAction}`, {
                  defaultValue: t('research:workbench.labels.lastAction', { action: excelSession.lastAction }),
                })}
              </p>
            ) : null}
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.previewSummary')}</p>
            {excelPreview ? (
              <>
                <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {excelPreview.sheetName}
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {t('research:workbench.labels.previewRowsCols', {
                    rows: excelPreview.totalRows,
                    cols: excelPreview.totalColumns,
                    previewRows: excelPreview.rows.length,
                  })}
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  {excelPreview.columns.slice(0, 4).map((column) => (
                    <Badge
                      key={column}
                      variant="outline"
                      className="rounded-full border-slate-200 bg-white/80 px-3 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                    >
                      {column}
                    </Badge>
                  ))}
                </div>
              </>
            ) : (
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                {t('research:workbench.status.noPreview')}
              </p>
            )}
          </article>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.currentResearchContext')}</p>
                <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {researchContext?.activeExcelContext
                    ? `${researchContext.activeExcelContext.workbookName} / ${researchContext.activeExcelContext.sheetName}`
                    : t('research:workbench.status.noExcelContext')}
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {researchContext?.activeExcelContext
                    ? t('research:workbench.labels.rowsCols', {
                      rows: researchContext.activeExcelContext.totalRows,
                      cols: researchContext.activeExcelContext.totalColumns,
                    })
                    : t('research:workbench.status.noExcelContextDescription')}
                </p>
                {researchContext?.activeExcelContext ? (
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    {t('research:workbench.labels.source', {
                      source: researchContext.activeExcelContext.source === 'excel-addin'
                        ? t('research:workbench.sourceType.excelAddin')
                        : t('research:workbench.sourceType.desktopFile'),
                    })}
                    {researchContext.activeExcelContext.selection?.kind
                      ? ` · ${t('research:workbench.labels.selectionKind', { kind: researchContext.activeExcelContext.selection.kind })}`
                      : ''}
                  </p>
                ) : null}
              </div>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!researchContext?.activeExcelContext && (researchContext?.activeMaterials.length ?? 0) === 0}
                onClick={() => void clearResearchContext()}
              >
                {t('research:workbench.actions.clearContext')}
              </Button>
            </div>

            {researchContext?.lastHandoffAt ? (
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                {t('research:workbench.labels.lastHandoff', { time: new Date(researchContext.lastHandoffAt).toLocaleString(displayLocale) })}
              </p>
            ) : null}

            {researchContext?.activeMaterials.length ? (
              <div className="mt-4 flex flex-wrap gap-2">
                {researchContext.activeMaterials.map((material) => (
                  <Badge
                    key={material.id}
                    variant="outline"
                    className="rounded-full border-slate-200 bg-white/80 px-3 py-1 text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
                  >
                    {material.name}
                  </Badge>
                ))}
              </div>
            ) : null}
          </article>

          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.localMaterials')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                data-testid="research-material-upload-button"
                disabled={isUploadingMaterials}
                onClick={() => materialsInputRef.current?.click()}
              >
                {isUploadingMaterials ? t('research:workbench.actions.uploadingMaterials') : t('research:workbench.actions.uploadMaterials')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!runtime?.learningMaterials.length}
                onClick={() => void refreshRuntime()}
              >
                {t('research:workbench.actions.refreshList')}
              </Button>
            </div>
            {runtime?.learningMaterials.length ? (
              <div className="mt-3 space-y-3" data-testid="research-materials-list">
                {runtime.learningMaterials.map((material) => {
                  const isActive = researchContext?.activeMaterialIds.includes(material.id) ?? false;
                  return (
                    <div
                      key={material.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-900/60"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900 dark:text-slate-100">{material.name}</p>
                        <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                          {(material.size / 1024).toFixed(1)} KB
                        </p>
                      </div>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-full"
                        size="sm"
                        data-testid={`research-material-toggle-${material.id}`}
                        onClick={() => void updateResearchContext({
                          activeMaterialIds: isActive
                            ? (researchContext?.activeMaterialIds ?? []).filter((id) => id !== material.id)
                            : [...(researchContext?.activeMaterialIds ?? []), material.id],
                        })}
                      >
                        {isActive ? t('research:workbench.actions.removeContext') : t('research:workbench.actions.addContext')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="rounded-full"
                        size="sm"
                        data-testid={`research-material-remove-${material.id}`}
                        disabled={removingMaterialId === material.id}
                        onClick={() => void removeLearningMaterial(material)}
                      >
                        {removingMaterialId === material.id ? t('research:workbench.actions.removing') : t('research:workbench.actions.remove')}
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                {t('research:workbench.status.noMaterials')}
              </p>
            )}
          </article>
        </div>

        <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-slate-400 dark:text-slate-500">{t('research:workbench.cards.excelBridge')}</p>
              <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                {t('research:workbench.labels.pairingPreferred')}
              </p>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                {t('research:workbench.labels.pairingDescription')}
              </p>
            </div>
            <Button
              type="button"
              variant="outline"
              className="rounded-full"
              disabled={!runtime}
              onClick={() => {
                void navigator.clipboard.writeText(runtime?.desktopBridge.pairingCode || '');
              }}
            >
              {t('research:workbench.actions.copyPairingCode')}
            </Button>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Pairing Code</p>
              <p className="mt-2 break-all font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {runtime?.desktopBridge.pairingCode || t('research:workbench.status.loading')}
              </p>
              <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                {t('research:workbench.labels.pairingHint')}
              </p>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('research:workbench.labels.hostApi')}</p>
              <p className="mt-2 break-all text-sm font-medium text-slate-800 dark:text-slate-100">
                {runtime?.desktopBridge.hostApiBaseUrl || t('research:workbench.status.loading')}
              </p>
            </div>

            <details
              open={bridgeAdvancedOpen}
              onToggle={(event) => setBridgeAdvancedOpen((event.currentTarget as HTMLDetailsElement).open)}
              className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t('research:workbench.labels.advancedConfig')}
              </summary>
              <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                {t('research:workbench.labels.advancedDescription')}
              </p>
              <div className="mt-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">{t('research:workbench.labels.bridgeToken')}</p>
                <p className="mt-2 break-all font-mono text-xs text-slate-700 dark:text-slate-200">
                  {runtime?.desktopBridge.excelAddinBridgeToken || t('research:workbench.status.loading')}
                </p>
              </div>
              <Button
                type="button"
                variant="outline"
                className="mt-4 rounded-full"
                disabled={!runtime}
                onClick={() => {
                  void navigator.clipboard.writeText(bridgeConfigJson);
                }}
              >
                {t('research:workbench.actions.copyBridgeJson')}
              </Button>
              <pre className="mt-4 overflow-x-auto rounded-2xl bg-slate-950 px-4 py-4 text-xs leading-6 text-slate-100">
                {bridgeConfigJson || '{\n  "hostApiBaseUrl": "...",\n  "excelAddinBridgeToken": "..."\n}'}
              </pre>
            </details>
          </div>
        </div>
      </section>
    </div>
  );
}
