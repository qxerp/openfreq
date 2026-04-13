import { AlertCircle, BookOpen, Clock3, Wrench } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export function ResearchGuidePage() {
  const { t } = useTranslation('research');
  const guideCards = [
    {
      title: t('guide.cards.includedTitle'),
      icon: BookOpen,
      body: t('guide.cards.includedBody'),
    },
    {
      title: t('guide.cards.excludedTitle'),
      icon: Clock3,
      body: t('guide.cards.excludedBody'),
    },
    {
      title: t('guide.cards.troubleshootingTitle'),
      icon: Wrench,
      body: t('guide.cards.troubleshootingBody'),
    },
    {
      title: t('guide.cards.placeholderTitle'),
      icon: AlertCircle,
      body: t('guide.cards.placeholderBody'),
    },
  ];

  return (
    <div className="space-y-6" data-testid="research-guide-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <h1 className="text-[40px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{t('guide.title')}</h1>
        <p className="mt-2 text-lg text-slate-500 dark:text-slate-400">
          {t('guide.description')}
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
