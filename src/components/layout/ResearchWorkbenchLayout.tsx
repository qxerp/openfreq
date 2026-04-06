import { useEffect, useMemo, useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bot, MessageCircleMore, Puzzle, Sparkles, UserRound, Zap } from 'lucide-react';
import { TitleBar } from './TitleBar';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';
import logoSvg from '@/assets/logo.svg';
import { useSettingsStore } from '@/stores/settings';
import { useChatStore } from '@/stores/chat';
import { useGatewayStore } from '@/stores/gateway';
import { getWorkspacePersonaContextSummary } from '@/lib/workspace-persona';
import { useTranslation } from 'react-i18next';

type SessionBucketKey =
  | 'today'
  | 'yesterday'
  | 'withinWeek'
  | 'withinTwoWeeks'
  | 'withinMonth'
  | 'older';

function getSessionBucket(activityMs: number, nowMs: number): SessionBucketKey {
  if (!activityMs || activityMs <= 0) return 'older';

  const now = new Date(nowMs);
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;

  if (activityMs >= startOfToday) return 'today';
  if (activityMs >= startOfYesterday) return 'yesterday';

  const daysAgo = (startOfToday - activityMs) / (24 * 60 * 60 * 1000);
  if (daysAgo <= 7) return 'withinWeek';
  if (daysAgo <= 14) return 'withinTwoWeeks';
  if (daysAgo <= 30) return 'withinMonth';
  return 'older';
}

const INITIAL_NOW_MS = Date.now();

export function ResearchWorkbenchLayout() {
  const { t } = useTranslation(['chat', 'settings']);
  const navigate = useNavigate();

  const RESEARCH_TABS = [
    { to: '/feature', label: t('chat:nav.feature'), icon: Sparkles },
    { to: '/skills', label: t('chat:nav.skills'), icon: Puzzle },
    { to: '/cron', label: t('chat:nav.cron'), icon: Zap },
    { to: '/channels', label: t('chat:nav.channels'), icon: MessageCircleMore },
  ] as const;

  const BOTTOM_TABS = [
    { to: '/profile', label: t('chat:nav.profile'), icon: UserRound },
    { to: '/guide', label: t('chat:nav.guide'), icon: Bot },
  ] as const;
  const location = useLocation();
  const workspacePersona = useSettingsStore((state) => state.workspacePersona);
  const researchAssistantName = useSettingsStore((s) => s.researchAssistantName);
  const sessions = useChatStore((s) => s.sessions);
  const currentSessionKey = useChatStore((s) => s.currentSessionKey);
  const sessionLabels = useChatStore((s) => s.sessionLabels);
  const sessionLastActivity = useChatStore((s) => s.sessionLastActivity);
  const switchSession = useChatStore((s) => s.switchSession);
  const newSession = useChatStore((s) => s.newSession);
  const loadSessions = useChatStore((s) => s.loadSessions);
  const loadHistory = useChatStore((s) => s.loadHistory);
  const gatewayStatus = useGatewayStore((s) => s.status);
  const [nowMs, setNowMs] = useState(INITIAL_NOW_MS);

  useEffect(() => {
    const timer = window.setInterval(() => setNowMs(Date.now()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (gatewayStatus.state !== 'running') return;
    let cancelled = false;
    const hasExistingMessages = useChatStore.getState().messages.length > 0;
    (async () => {
      await loadSessions();
      if (cancelled) return;
      await loadHistory(hasExistingMessages);
    })();
    return () => {
      cancelled = true;
    };
  }, [gatewayStatus.state, loadHistory, loadSessions]);

  const workspacePersonaSummary = getWorkspacePersonaContextSummary(workspacePersona);

  const sessionBuckets = useMemo(() => {
    const bucketOrder: Array<{ key: SessionBucketKey; label: string }> = [
      { key: 'today', label: t('chat:historyBuckets.today') },
      { key: 'yesterday', label: t('chat:historyBuckets.yesterday') },
      { key: 'withinWeek', label: t('chat:historyBuckets.withinWeek') },
      { key: 'withinTwoWeeks', label: t('chat:historyBuckets.withinTwoWeeks') },
      { key: 'withinMonth', label: t('chat:historyBuckets.withinMonth') },
      { key: 'older', label: t('chat:historyBuckets.older') },
    ];

    const grouped = bucketOrder.map((bucket) => ({ ...bucket, sessions: [] as typeof sessions }));
    const groupedMap = Object.fromEntries(grouped.map((bucket) => [bucket.key, bucket])) as Record<
      SessionBucketKey,
      (typeof grouped)[number]
    >;

    for (const session of [...sessions].sort(
      (a, b) => (sessionLastActivity[b.key] ?? 0) - (sessionLastActivity[a.key] ?? 0),
    )) {
      const bucketKey = getSessionBucket(sessionLastActivity[session.key] ?? 0, nowMs);
      groupedMap[bucketKey].sessions.push(session);
    }

    return grouped.filter((bucket) => bucket.sessions.length > 0);
  }, [nowMs, sessionLastActivity, sessions, t]);

  return (
    <div
      data-testid="main-layout"
      className="flex h-screen flex-col overflow-hidden bg-[radial-gradient(circle_at_top,#e8edf8_0%,#f7f8fc_55%,#f1f5f9_100%)] text-slate-900 dark:bg-[radial-gradient(circle_at_top,#1f2d45_0%,#101828_55%,#0b1220_100%)] dark:text-slate-100"
    >
      <TitleBar />

      <div className="flex items-center gap-2 border-b border-slate-200/80 bg-[#e7ebf7]/95 px-4 py-2 text-sm dark:border-slate-800 dark:bg-[#142033]/90">
        <div className="rounded-2xl bg-white/85 px-4 py-1.5 font-semibold text-slate-800 shadow-sm dark:bg-slate-900/70 dark:text-slate-100">
            {t('chat:researchWorkbench.brandTitle')}
        </div>
      </div>

      <div className="flex flex-1 overflow-hidden">
        <aside className="flex w-[350px] shrink-0 flex-col border-r border-slate-200/70 bg-white/45 px-5 py-5 backdrop-blur-sm dark:border-slate-800/80 dark:bg-slate-950/30">
          <div className="rounded-[28px] border border-white/80 bg-white/90 p-5 shadow-[0_16px_40px_rgba(124,131,177,0.12)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_16px_40px_rgba(0,0,0,0.28)]">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 items-center justify-center rounded-2xl bg-[linear-gradient(145deg,#ffb38b,#f06b3c_50%,#8b3d2d)] shadow-sm">
                  <img src={logoSvg} alt="FreqClaw" className="h-6 w-6" />
                </div>
                <div>
                  <p className="text-[22px] font-semibold leading-none text-slate-900 dark:text-slate-50">{researchAssistantName}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">{t('chat:researchWorkbench.assistantSubtitle')}</p>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                className="rounded-2xl border-orange-200 bg-orange-50 px-4 text-orange-800 hover:bg-orange-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                onClick={() => {
                  newSession();
                  navigate('/chat?new=1');
                }}
              >
                {t('chat:researchWorkbench.newChat')}
              </Button>
            </div>

            <div className="mt-4 flex flex-wrap gap-2">
              {RESEARCH_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = location.pathname === tab.to;
                return (
                  <NavLink
                    key={tab.to}
                    to={tab.to}
                    data-testid={
                      'research-nav-' + tab.to.slice(1)
                    }
                    className={cn(
                      'inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm transition-colors',
                      active
                        ? 'bg-orange-100 text-orange-800 dark:bg-slate-700 dark:text-orange-200'
                        : 'bg-slate-100/80 text-slate-600 hover:bg-slate-200/80 dark:bg-slate-800/90 dark:text-slate-300 dark:hover:bg-slate-700',
                    )}
                  >
                    <Icon className="h-3.5 w-3.5" />
                    <span>{tab.label}</span>
                  </NavLink>
                );
              })}
            </div>
          </div>

          <div className="mt-5 flex-1 overflow-y-auto">
            <div className="mb-3">
              <h2 className="text-[18px] font-semibold text-slate-900 dark:text-slate-100">{t('chat:researchWorkbench.recentChats')}</h2>
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{t('chat:researchWorkbench.recentChatsDesc')}</p>
            </div>

            <div className="space-y-4">
              {sessionBuckets.map((bucket) => (
                <section key={bucket.key}>
                  <p className="mb-2 px-1 text-xs font-medium uppercase tracking-[0.18em] text-slate-400 dark:text-slate-500">
                    {bucket.label}
                  </p>
                  <div className="space-y-3">
                    {bucket.sessions.map((session) => {
                      const label =
                        sessionLabels[session.key] ?? session.label ?? session.displayName ?? session.key;
                      const active = currentSessionKey === session.key && location.pathname === '/chat';
                      return (
                        <button
                          key={session.key}
                          type="button"
                          onClick={() => {
                            switchSession(session.key);
                            navigate(`/chat?session=${session.key}`);
                          }}
                          className={cn(
                            'w-full rounded-[24px] border px-4 py-4 text-left shadow-sm transition-colors',
                            active
                              ? 'border-orange-200 bg-white text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100'
                              : 'border-white/80 bg-white/82 text-slate-700 hover:bg-white dark:border-slate-800/80 dark:bg-slate-900/80 dark:text-slate-300 dark:hover:bg-slate-900',
                          )}
                        >
                          <div className="flex items-start justify-between gap-3">
                            <p className="line-clamp-2 text-[15px] font-semibold leading-6">{label}</p>
                            <span className="shrink-0 text-xs text-slate-400 dark:text-slate-500">
                              {new Date(sessionLastActivity[session.key] ?? nowMs).toLocaleDateString('zh-CN', {
                                month: '2-digit',
                                day: '2-digit',
                              })}
                            </span>
                          </div>
                          <p className="mt-2 line-clamp-2 text-sm text-slate-500 dark:text-slate-400">
                            {t('chat:researchWorkbench.clickToContinue')}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </section>
              ))}

              {sessionBuckets.length === 0 && (
                <div className="rounded-[24px] border border-dashed border-slate-300 bg-white/75 p-6 text-sm text-slate-500 dark:border-slate-700 dark:bg-slate-900/70 dark:text-slate-400">
                  {t('chat:researchWorkbench.noHistory')}
                </div>
              )}
            </div>
          </div>

          <div className="mt-4 space-y-3">
            <div className="rounded-[24px] border border-white/80 bg-white/80 p-4 shadow-sm dark:border-slate-800/80 dark:bg-slate-900/80">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-sm font-semibold text-slate-900 dark:text-slate-100">{t('chat:researchWorkbench.currentMode')}</p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    {workspacePersona === 'freq-claw'
                      ? t('settings:appearance.workspacePersonaFreqClaw', {
                          defaultValue: 'FreqClaw Research',
                        })
                      : t('settings:appearance.workspacePersonaClawx', { defaultValue: 'Classic' })}
                  </p>
                </div>
                <Badge className="rounded-full border-orange-200 bg-orange-50 text-orange-800 shadow-none dark:border-slate-700 dark:bg-slate-800 dark:text-orange-200">
                  persona
                </Badge>
              </div>
              <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                <span className="font-medium text-slate-700 dark:text-slate-300">{t('chat:researchWorkbench.loaded')}</span>{' '}
                <span className="font-mono">{workspacePersonaSummary}</span>
              </p>
            </div>

            <div className="rounded-[24px] border border-white/80 bg-white/80 p-3 shadow-sm dark:border-slate-800/80 dark:bg-slate-900/80">
              <div className="grid grid-cols-2 gap-2">
                {BOTTOM_TABS.map((tab) => {
                  const Icon = tab.icon;
                  const active = location.pathname === tab.to;
                  return (
                    <NavLink
                      key={tab.to}
                      to={tab.to}
                      data-testid={
                        'research-nav-' + tab.to.slice(1)
                      }
                      className={cn(
                        'inline-flex items-center justify-center gap-2 rounded-2xl px-4 py-3 text-sm font-semibold transition-colors',
                        active
                          ? 'bg-orange-100 text-orange-800 dark:bg-slate-700 dark:text-orange-200'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700',
                      )}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{tab.label}</span>
                    </NavLink>
                  );
                })}
              </div>
            </div>
          </div>
        </aside>

        <main data-testid="main-content" className="flex-1 overflow-auto px-10 py-8">
          <div className="mx-auto max-w-[1320px]">
            <Outlet />
          </div>
        </main>
      </div>
    </div>
  );
}
