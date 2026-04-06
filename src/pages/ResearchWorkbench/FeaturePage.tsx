import { useEffect, useRef, useState } from 'react';
import { Upload, Pencil, X, Loader2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useSettingsStore } from '@/stores/settings';
import { uploadLearningMaterial, type LearningMaterial } from '@/lib/host-api';

export function ResearchFeaturePage() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const nameInputRef = useRef<HTMLInputElement>(null);
  const [isUploading, setIsUploading] = useState(false);
  const researchAssistantName = useSettingsStore((s) => s.researchAssistantName);
  const setResearchAssistantName = useSettingsStore((s) => s.setResearchAssistantName);
  const learningMaterials = useSettingsStore((s) => s.learningMaterials);
  const setLearningMaterials = useSettingsStore((s) => s.setLearningMaterials);
  const [isEditingName, setIsEditingName] = useState(false);
  const [nameInput, setNameInput] = useState(researchAssistantName);

  useEffect(() => {
    if (isEditingName && nameInputRef.current) {
      nameInputRef.current.focus();
    }
  }, [isEditingName]);

  const handleNameSave = () => {
    const trimmed = nameInput.trim();
    if (trimmed) {
      setResearchAssistantName(trimmed);
    } else {
      setNameInput(researchAssistantName);
    }
    setIsEditingName(false);
  };

  const handleNameKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      handleNameSave();
    } else if (e.key === 'Escape') {
      setNameInput(researchAssistantName);
      setIsEditingName(false);
    }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.length) return;
    setIsUploading(true);
    try {
      const files = Array.from(e.target.files);
      const newMaterials: LearningMaterial[] = [];
      for (const file of files) {
        const mat = await uploadLearningMaterial(file);
        newMaterials.push(mat);
      }
      setLearningMaterials([...learningMaterials, ...newMaterials]);
    } catch (err) {
      console.error('Upload failed:', err);
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  return (
    <div className="space-y-6" data-testid="research-feature-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <h1 className="text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">我的小龙虾</h1>

        <div className="mt-6 space-y-4">
          <div className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">名称</p>
            <div className="mt-2 flex items-center gap-2">
              {isEditingName ? (
                <input
                  ref={nameInputRef}
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  onBlur={handleNameSave}
                  onKeyDown={handleNameKeyDown}
                  className="w-full rounded-lg border border-orange-200 bg-white px-3 py-1 text-[30px] font-semibold tracking-tight text-slate-900 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-50"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setNameInput(researchAssistantName);
                    setIsEditingName(true);
                  }}
                  className="flex items-center gap-2 text-[30px] font-semibold tracking-tight text-slate-900 dark:text-slate-50"
                >
                  {researchAssistantName}
                  <Pencil className="h-5 w-5 shrink-0 text-slate-400" />
                </button>
              )}
            </div>
          </div>

          <div className="rounded-[24px] border border-slate-100 bg-slate-50/70 p-5 dark:border-slate-800 dark:bg-slate-800/60">
            <p className="text-sm text-slate-400 dark:text-slate-500">性格描述</p>
            <p className="mt-3 text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              我是你的鑫运小龙虾投研助手，常年潜伏在信息海底，一边挥舞小钳子翻数据，一边帮你把市场里的关键信号捞出来。
              你只需要提出研究目标，我负责串起资讯、数据、公告和研报，把复杂线索整理成可执行结论。
              一旦发现值得继续跟踪的方向，我会优先把核心变化、风险点和下一步动作讲清楚。
            </p>
          </div>
        </div>
      </section>

      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <h2 className="text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">培养我的小龙虾</h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">看新闻、读研报、喂文档，让它更懂你的交易和研究语境。</p>

        <div className="mt-6 grid gap-4 xl:grid-cols-4">
          <input
            type="file"
            ref={fileInputRef}
            onChange={handleFileChange}
            multiple
            accept=".pdf,.doc,.docx,.txt,.md,.xlsx,.xls"
            className="hidden"
          />
          <article
            onClick={isUploading ? undefined : () => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                fileInputRef.current?.click();
              }
            }}
            className={`rounded-[24px] border border-orange-100 bg-[linear-gradient(135deg,rgba(255,239,233,0.96),rgba(249,230,223,0.96))] p-5 shadow-sm dark:border-slate-700 dark:bg-[linear-gradient(135deg,rgba(36,32,28,0.96),rgba(21,28,42,0.96))] ${isUploading ? 'opacity-60 pointer-events-none' : 'cursor-pointer'}`}
          >
            <h3 className="text-xl font-semibold text-orange-800 dark:text-orange-300">
              {isUploading ? '上传中...' : '选择本地文件'}
            </h3>
            <div className="mt-10 flex h-[120px] items-center justify-center rounded-[20px] bg-orange-50 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
              {isUploading ? (
                <Loader2 className="h-8 w-8 animate-spin" />
              ) : (
                <Upload className="h-8 w-8" />
              )}
            </div>
          </article>
        </div>

        {learningMaterials.length > 0 && (
          <div className="mt-6 space-y-3">
            {learningMaterials.map((mat) => (
              <div
                key={mat.id}
                className="flex items-center justify-between rounded-[16px] border border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-700 dark:bg-slate-800/60"
              >
                <div className="flex items-center gap-3 min-w-0">
                  <Upload className="h-4 w-4 shrink-0 text-orange-500" />
                  <span className="truncate text-sm font-medium text-slate-700 dark:text-slate-200">
                    {mat.name}
                  </span>
                  <span className="shrink-0 text-xs text-slate-400">
                    ({(mat.size / 1024).toFixed(1)} KB)
                  </span>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => {
                      navigate(`/chat?new=1&learn=${mat.id}`);
                    }}
                    className="rounded-full px-3 py-1 text-xs font-semibold text-orange-700 hover:bg-orange-100 dark:text-orange-300 dark:hover:bg-orange-900/30"
                  >
                    立即学习
                  </button>
                  <button
                    type="button"
                    onClick={() => setLearningMaterials(learningMaterials.filter((m) => m.id !== mat.id))}
                    className="rounded-full p-1 text-slate-400 hover:bg-slate-200 hover:text-slate-600 dark:hover:bg-slate-700 dark:hover:text-slate-300"
                    title="Remove"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
