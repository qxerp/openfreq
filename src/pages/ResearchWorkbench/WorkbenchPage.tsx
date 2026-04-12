import { useEffect, useRef, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { useNavigate } from 'react-router-dom';
import { hostApiFetch, uploadLearningMaterial, type LearningMaterial } from '@/lib/host-api';
import type { WorkbenchRuntimePayload } from '@/types/workbench';
import type { ExcelContextPayload } from '../../../shared/excel-context';

const MODE_SUMMARY: Record<string, { title: string; description: string; badge: string }> = {
  personal: {
    title: 'Personal',
    description: '聚焦本地研究资料、个人工作流和即时对话。',
    badge: 'Local-first',
  },
  enterprise: {
    title: 'Enterprise',
    description: '聚焦企业接入、设备可信状态和组织内协作入口。',
    badge: 'Org-ready',
  },
  mixed: {
    title: 'Mixed',
    description: '同时保留本地研究资料和企业接入能力，适合混合场景。',
    badge: 'Hybrid',
  },
};

const EXCEL_ACTION_LABEL: Record<string, string> = {
  import: '最近动作：已导入预览',
  clear: '最近动作：已清空导入',
  'handoff-workbench': '最近动作：已标记到工作台',
  'handoff-chat': '最近动作：已发起后续分析',
};

export function ResearchWorkbenchPage() {
  const navigate = useNavigate();
  const materialsInputRef = useRef<HTMLInputElement>(null);
  const [runtime, setRuntime] = useState<WorkbenchRuntimePayload | null>(null);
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
    return () => {
      cancelled = true;
    };
  }, []);

  const summary = MODE_SUMMARY[runtime?.mode || 'personal'];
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
              Research Workbench
            </p>
            <h1 className="mt-3 text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">
              研究工作台壳
            </h1>
            <p className="mt-3 max-w-2xl text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              当前版本保留最小可用闭环：模式切换、本地 runtime 摘要、Excel Companion 本地导入预览，以及企业登录与设备注册占位版。
            </p>
          </div>
          <Badge className="rounded-full border-orange-200 bg-orange-50 px-4 py-1 text-orange-800 shadow-none dark:border-slate-700 dark:bg-slate-800 dark:text-orange-200">
            {summary.badge}
          </Badge>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-3">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">当前模式</p>
            <h2 className="mt-2 text-2xl font-semibold text-slate-900 dark:text-slate-100">{summary.title}</h2>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">{summary.description}</p>
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">本阶段范围</p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              不接正式 Wind / 钢联，不做周报生成，只验证本地壳层、状态和交互骨架。
            </p>
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">本地 runtime</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {runtime?.gateway.state || 'loading'}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              Gateway 端口：{runtime?.gateway.port ?? 18789}
            </p>
          </article>
        </div>

        <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
          <p className="text-sm text-slate-400 dark:text-slate-500">下一步入口</p>
          <div className="mt-3 flex flex-wrap gap-2">
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/chat?new=1')}>
              开始新对话
            </Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/excel-companion')}>
              打开 Excel Companion
            </Button>
            <Button type="button" variant="outline" className="rounded-full" onClick={() => navigate('/enterprise-access')}>
              打开 Enterprise Access
            </Button>
          </div>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[0.9fr_1.1fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">最近 Excel 上下文</p>
            <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
              {excelSession?.fileName || '尚未导入本地数据集'}
            </p>
            <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
              {excelSession?.importedAt
                ? `最近导入时间：${new Date(excelSession.importedAt).toLocaleString('zh-CN')}`
                : '导入 Excel / CSV 后，工作台会在这里显示最近一次本地数据上下文。'}
            </p>
            {excelSession?.lastAction ? (
              <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                {EXCEL_ACTION_LABEL[excelSession.lastAction] || `最近动作：${excelSession.lastAction}`}
              </p>
            ) : null}
          </article>
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">预览摘要</p>
            {excelPreview ? (
              <>
                <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {excelPreview.sheetName}
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {excelPreview.totalRows} 行 / {excelPreview.totalColumns} 列，当前展示前 {excelPreview.rows.length} 行。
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
                还没有可复用的表格结构预览。Phase 2 完成后，Excel Companion 会把最近一次导入的结构摘要显示在这里。
              </p>
            )}
          </article>
        </div>

        <div className="mt-6 grid gap-4 xl:grid-cols-[0.95fr_1.05fr]">
          <article className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="text-sm text-slate-400 dark:text-slate-500">当前研究上下文</p>
                <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                  {researchContext?.activeExcelContext
                    ? `${researchContext.activeExcelContext.workbookName} / ${researchContext.activeExcelContext.sheetName}`
                    : '尚未设置当前 Excel 上下文'}
                </p>
                <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                  {researchContext?.activeExcelContext
                    ? `${researchContext.activeExcelContext.totalRows} 行 / ${researchContext.activeExcelContext.totalColumns} 列`
                    : '从 Excel Companion 标记到工作台后，这里会保留当前数据上下文。'}
                </p>
                {researchContext?.activeExcelContext ? (
                  <p className="mt-2 text-xs text-slate-400 dark:text-slate-500">
                    来源：{researchContext.activeExcelContext.source === 'excel-addin' ? 'Excel Add-in' : 'Desktop 文件导入'}
                    {researchContext.activeExcelContext.selection?.kind
                      ? ` · 选择类型：${researchContext.activeExcelContext.selection.kind}`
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
                清除上下文
              </Button>
            </div>

            {researchContext?.lastHandoffAt ? (
              <p className="mt-3 text-xs text-slate-400 dark:text-slate-500">
                最近交接：{new Date(researchContext.lastHandoffAt).toLocaleString('zh-CN')}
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
            <p className="text-sm text-slate-400 dark:text-slate-500">本地研究资料</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                data-testid="research-material-upload-button"
                disabled={isUploadingMaterials}
                onClick={() => materialsInputRef.current?.click()}
              >
                {isUploadingMaterials ? '上传中…' : '上传资料'}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="rounded-full"
                disabled={!runtime?.learningMaterials.length}
                onClick={() => void refreshRuntime()}
              >
                刷新列表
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
                        {isActive ? '移出上下文' : '加入上下文'}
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
                        {removingMaterialId === material.id ? '删除中…' : '删除'}
                      </Button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                还没有本地研究资料。后续可以把 Learning Materials 接进这里作为当前研究上下文的一部分。
              </p>
            )}
          </article>
        </div>

        <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm text-slate-400 dark:text-slate-500">Excel Add-in Bridge</p>
              <p className="mt-2 text-lg font-semibold text-slate-900 dark:text-slate-100">
                Pairing Code 优先
              </p>
              <p className="mt-3 text-sm leading-7 text-slate-600 dark:text-slate-300">
                现在主路径是把 Pairing Code 贴到 Excel Add-in，再让 Add-in 自动探测本机 Desktop runtime。Bridge Token 和 JSON 导入只作为高级兜底。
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
              复制 Pairing Code
            </Button>
          </div>

          <div className="mt-4 grid gap-4 xl:grid-cols-[0.8fr_1.2fr]">
            <div className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60">
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Pairing Code</p>
              <p className="mt-2 break-all font-mono text-lg font-semibold text-slate-900 dark:text-slate-100">
                {runtime?.desktopBridge.pairingCode || 'loading'}
              </p>
              <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                在 Excel Add-in 中输入这串 code，先点 Auto Detect Desktop，再读取 workbook 并推送上下文。
              </p>
              <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Host API</p>
              <p className="mt-2 break-all text-sm font-medium text-slate-800 dark:text-slate-100">
                {runtime?.desktopBridge.hostApiBaseUrl || 'loading'}
              </p>
            </div>

            <details
              open={bridgeAdvancedOpen}
              onToggle={(event) => setBridgeAdvancedOpen((event.currentTarget as HTMLDetailsElement).open)}
              className="rounded-2xl border border-slate-200 bg-white/80 p-4 dark:border-slate-700 dark:bg-slate-900/60"
            >
              <summary className="cursor-pointer list-none text-sm font-semibold text-slate-900 dark:text-slate-100">
                高级配置
              </summary>
              <p className="mt-3 text-xs leading-6 text-slate-500 dark:text-slate-400">
                仅在自动探测不可用时使用。可以手动复制 Bridge JSON 或直接使用长期 bridge token。
              </p>
              <div className="mt-4">
                <p className="text-xs uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">Bridge Token</p>
                <p className="mt-2 break-all font-mono text-xs text-slate-700 dark:text-slate-200">
                  {runtime?.desktopBridge.excelAddinBridgeToken || 'loading'}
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
                复制 Bridge JSON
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
