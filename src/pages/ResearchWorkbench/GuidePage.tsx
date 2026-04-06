import { useState } from 'react';
import { AlertCircle, BookOpen, ExternalLink, MessageSquareWarning, Wrench } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { hostApiFetch } from '@/lib/host-api';
import { toast } from 'sonner';
import { toUserMessage } from '@/lib/api-client';

type GuideTabId = 'quickstart' | 'faq' | 'troubleshooting' | 'channels';

const guideTabs: Array<{ id: GuideTabId; label: string }> = [
  { id: 'quickstart', label: '快速开始' },
  { id: 'faq', label: '常见问题' },
  { id: 'troubleshooting', label: '故障排除' },
  { id: 'channels', label: '渠道接入' },
];

const quickstartSteps = [
  '先确认模型、渠道和工作区都已经配置完成，再开始长任务。',
  '优先从“技能”和“任务”里调用已有能力，不要每次都从零描述流程。',
  '遇到异常时，先看日志与状态，再决定是否重启 Gateway 或重建任务。',
];

const troubleshootingCommands = [
  'openclaw status',
  'openclaw status --all',
  'openclaw gateway probe',
  'openclaw logs --follow',
  'openclaw doctor',
];

const faqItems = [
  {
    question: '为什么有时回复慢，或者感觉机器人“卡住”了？',
    answer:
      '先看当前任务是不是在跑重工具链或长上下文任务。复杂任务建议拆成技能、任务或分步提问；同时检查模型配额和 Gateway 状态。',
  },
  {
    question: '为什么技能或任务看起来存在，但执行失败？',
    answer:
      '这通常不是页面问题，而是底层 Gateway、渠道凭据或工具配置没就绪。优先检查对应技能配置、渠道配置和 OpenClaw 状态。',
  },
  {
    question: '换机器后如何继续使用当前配置？',
    answer:
      '核心是迁移 OpenClaw 配置、工作区文档和渠道凭据。不要只拷贝前端界面文件，真正生效的是底层配置和会话状态。',
  },
];

async function openLocalGuide(channel: 'feishu' | 'dingtalk') {
  try {
    const result = await hostApiFetch<{ success: boolean; error?: string }>('/api/app/lanfeng-guide/open', {
      method: 'POST',
      body: JSON.stringify({ channel }),
    });
    if (!result.success) {
      throw new Error(result.error || 'Failed to open guide');
    }
  } catch (error) {
    toast.error(`Failed to open guide: ${toUserMessage(error)}`);
  }
}

export function ResearchGuidePage() {
  const [activeTab, setActiveTab] = useState<GuideTabId>('quickstart');

  return (
    <div className="space-y-6" data-testid="research-guide-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <h1 className="text-[40px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">养虾指南</h1>
        <p className="mt-2 text-lg text-slate-500 dark:text-slate-400">
          参考 WinClaw 本地帮助中心整理的使用、接入与排障入口。
        </p>

        <div className="mt-6 flex flex-wrap gap-3">
          {guideTabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={
                activeTab === tab.id
                  ? 'rounded-full bg-orange-100 px-4 py-2 text-sm font-semibold text-orange-800 dark:bg-slate-700 dark:text-orange-200'
                  : 'rounded-full bg-slate-100 px-4 py-2 text-sm font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300'
              }
            >
              {tab.label}
            </button>
          ))}
        </div>
      </section>

      {activeTab === 'quickstart' && (
        <section className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
                <BookOpen className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">开始使用的最短路径</h2>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  这是 WinClaw 帮助文档里最有价值的一层：先排障，再接入，再稳定运行。
                </p>
              </div>
            </div>

            <div className="mt-6 space-y-4">
              {quickstartSteps.map((step, index) => (
                <div
                  key={step}
                  className="rounded-[24px] border border-orange-100 bg-orange-50/60 p-5 dark:border-slate-700 dark:bg-slate-800/60"
                >
                  <p className="text-xs font-semibold uppercase tracking-[0.2em] text-orange-700 dark:text-orange-300">
                    Step 0{index + 1}
                  </p>
                  <p className="mt-2 text-[15px] leading-8 text-slate-600 dark:text-slate-300">{step}</p>
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">推荐先检查</h2>
            <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-800/60">
              <ul className="list-disc space-y-3 pl-5 text-[15px] leading-8 text-slate-600 dark:text-slate-300">
                <li>模型认证是否可用</li>
                <li>渠道配置是否真的连通</li>
                <li>技能是否已启用且配置项有效</li>
                <li>Gateway 是否在线且日志正常</li>
              </ul>
            </div>
          </article>
        </section>
      )}

      {activeTab === 'faq' && (
        <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
          <div className="flex items-center gap-3">
            <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
              <MessageSquareWarning className="h-5 w-5" />
            </div>
            <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">常见问题</h2>
          </div>
          <div className="mt-6 space-y-4">
            {faqItems.map((item) => (
              <article
                key={item.question}
                className="rounded-[24px] border border-slate-100 bg-slate-50/60 p-5 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <h3 className="text-lg font-semibold text-slate-900 dark:text-slate-100">{item.question}</h3>
                <p className="mt-3 text-[15px] leading-8 text-slate-600 dark:text-slate-300">{item.answer}</p>
              </article>
            ))}
          </div>
        </section>
      )}

      {activeTab === 'troubleshooting' && (
        <section className="grid gap-6 xl:grid-cols-[1fr_1fr]">
          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
                <Wrench className="h-5 w-5" />
              </div>
              <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">最先运行的命令</h2>
            </div>
            <div className="mt-6 rounded-[24px] border border-slate-100 bg-slate-950 p-5 font-mono text-sm text-slate-100 dark:border-slate-800">
              {troubleshootingCommands.map((command) => (
                <div key={command} className="py-1">
                  {command}
                </div>
              ))}
            </div>
          </article>

          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <div className="flex items-center gap-3">
              <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
                <AlertCircle className="h-5 w-5" />
              </div>
              <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">建议排查顺序</h2>
            </div>
            <ol className="mt-6 space-y-4 text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              <li>1. 先看 `openclaw status` 和 `openclaw doctor`。</li>
              <li>2. 如果是技能或任务执行失败，再看对应技能配置、模型与渠道凭据。</li>
              <li>3. 如果是页面点了没反应，优先看 Gateway 是否在线，再看主进程日志。</li>
              <li>4. 如果是接入问题，直接打开下方飞书 / 钉钉本地指南逐步核对。</li>
            </ol>
          </article>
        </section>
      )}

      {activeTab === 'channels' && (
        <section className="grid gap-6 xl:grid-cols-2">
          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">飞书接入指南</h2>
            <p className="mt-3 text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              直接打开 WinClaw 安装包内同款本地 HTML 指引，按步骤配置应用、权限、事件订阅和回调。
            </p>
            <Button
              type="button"
              className="mt-6 rounded-full bg-orange-600 px-5 text-white hover:bg-orange-700 dark:bg-orange-500 dark:hover:bg-orange-600"
              onClick={() => void openLocalGuide('feishu')}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              打开飞书接入指南
            </Button>
          </article>

          <article className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
            <h2 className="text-[28px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">钉钉接入指南</h2>
            <p className="mt-3 text-[15px] leading-8 text-slate-600 dark:text-slate-300">
              直接打开 WinClaw 安装包内同款本地 HTML 指引，核对 Client ID、Client Secret、机器人和消息测试流程。
            </p>
            <Button
              type="button"
              className="mt-6 rounded-full bg-orange-600 px-5 text-white hover:bg-orange-700 dark:bg-orange-500 dark:hover:bg-orange-600"
              onClick={() => void openLocalGuide('dingtalk')}
            >
              <ExternalLink className="mr-2 h-4 w-4" />
              打开钉钉接入指南
            </Button>
          </article>
        </section>
      )}
    </div>
  );
}
