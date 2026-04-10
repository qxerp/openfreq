import { AlertCircle, BookOpen, Clock3, Wrench } from 'lucide-react';

const guideCards = [
  {
    title: '当前阶段包含什么',
    icon: BookOpen,
    body: '研究工作台导航壳、Personal / Enterprise / Mixed 模式切换、本地 runtime 适配层、Excel Companion 占位版、企业登录与设备注册占位版。',
  },
  {
    title: '当前阶段不包含什么',
    icon: Clock3,
    body: '不接正式 Wind / 钢联，不做周报生成，不接真实企业 SSO，也不做正式权限体系。',
  },
  {
    title: '遇到问题先看哪里',
    icon: Wrench,
    body: '优先确认 Gateway 是否在线，再检查设置页里的模型配置、本地 runtime 状态，以及是否切到了正确的工作台模式。',
  },
  {
    title: '为什么还保留占位页',
    icon: AlertCircle,
    body: '这一阶段目标是先验证壳层与状态流，不提前接正式外部系统，避免把产品决策和底层接入耦在一起。',
  },
];

export function ResearchGuidePage() {
  return (
    <div className="space-y-6" data-testid="research-guide-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <h1 className="text-[40px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">Guide</h1>
        <p className="mt-2 text-lg text-slate-500 dark:text-slate-400">
          研究工作台壳的当前范围说明与排障入口。
        </p>

        <div className="mt-6 grid gap-6 xl:grid-cols-2">
          {guideCards.map((card) => {
            const Icon = card.icon;
            return (
              <article
                key={card.title}
                className="rounded-[28px] border border-slate-100 bg-slate-50/60 p-6 dark:border-slate-800 dark:bg-slate-800/60"
              >
                <div className="flex items-center gap-3">
                  <div className="rounded-2xl bg-orange-100 p-3 text-orange-700 dark:bg-slate-800 dark:text-orange-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-[24px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{card.title}</h2>
                </div>
                <p className="mt-4 text-[15px] leading-8 text-slate-600 dark:text-slate-300">{card.body}</p>
              </article>
            );
          })}
        </div>
      </section>
    </div>
  );
}
