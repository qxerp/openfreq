import { useEffect, useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { ChannelConfigModal } from '@/components/channels/ChannelConfigModal';
import { hostApiFetch } from '@/lib/host-api';
import feishuIcon from '@/assets/channels/feishu.svg';
import dingtalkIcon from '@/assets/channels/dingtalk.svg';
import wechatIcon from '@/assets/channels/wechat.svg';
import type { ChannelType } from '@/types/channel';

type ChannelAccountItem = {
  accountId: string;
  name: string;
  configured: boolean;
  status: 'connected' | 'connecting' | 'disconnected' | 'error';
};

type ChannelGroupItem = {
  channelType: string;
  defaultAccountId: string;
  status: 'connected' | 'connecting' | 'disconnected' | 'error';
  accounts: ChannelAccountItem[];
};

const channelCards: Array<{
  type: ChannelType;
  name: string;
  icon: string;
  description: string;
}> = [
  {
    type: 'wechat',
    name: '微信',
    icon: wechatIcon,
    description: '连接微信后，可以接收提醒、任务通知和研究结论。默认提供扫码绑定入口。',
  },
  {
    type: 'feishu',
    name: '飞书',
    icon: feishuIcon,
    description: '连接后可直接在飞书 App 中与 FreqClaw 对话。',
  },
  {
    type: 'dingtalk',
    name: '钉钉',
    icon: dingtalkIcon,
    description: '连接后可直接在钉钉 App 中与 FreqClaw 对话。',
  },
];

export function ResearchChannelsPage() {
  const [channelGroups, setChannelGroups] = useState<ChannelGroupItem[]>([]);
  const [selectedChannelType, setSelectedChannelType] = useState<ChannelType | null>(null);
  const [showConfigModal, setShowConfigModal] = useState(false);

  useEffect(() => {
    void (async () => {
      try {
        const result = await hostApiFetch<{ success: boolean; channels?: ChannelGroupItem[] }>(
          '/api/channels/accounts',
        );
        setChannelGroups(result.channels || []);
      } catch (error) {
        console.error('Failed to load channel status', error);
      }
    })();
  }, []);

  const channelStatusMap = useMemo(
    () => Object.fromEntries(channelGroups.map((group) => [group.channelType, group.status])),
    [channelGroups],
  );

  return (
    <div className="space-y-6" data-testid="research-channels-page">
      <section className="rounded-[32px] border border-white/90 bg-white/88 p-8 shadow-[0_20px_50px_rgba(113,123,178,0.10)] dark:border-slate-800/80 dark:bg-slate-900/85 dark:shadow-[0_20px_50px_rgba(0,0,0,0.28)]">
        <span className="rounded-full bg-orange-100 px-5 py-3 text-sm font-semibold text-orange-800 dark:bg-slate-700 dark:text-orange-200">
          连接
        </span>
        <h1 className="mt-6 text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">可用移动端连接</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">优先连接消息渠道，让你能随时召唤你的鑫运小龙虾。</p>

        <div className="mt-8 grid gap-4 xl:grid-cols-3">
          {channelCards.map((channel) => {
            const status = channelStatusMap[channel.type] ?? 'disconnected';
            const connected = status === 'connected';
            return (
              <article
                key={channel.type}
                className="rounded-[28px] border border-orange-100 bg-white p-6 shadow-[0_16px_40px_rgba(113,123,178,0.08)] dark:border-slate-700 dark:bg-slate-900"
              >
                <div className="flex items-start justify-between gap-3">
                  <img src={channel.icon} alt={channel.name} className="h-14 w-14 rounded-2xl object-contain" />
                  <span
                    className={
                      connected
                        ? 'rounded-full bg-emerald-50 px-4 py-2 text-sm font-semibold text-emerald-600 dark:bg-emerald-950/40 dark:text-emerald-300'
                        : 'rounded-full bg-slate-100 px-4 py-2 text-sm font-semibold text-slate-400 dark:bg-slate-800 dark:text-slate-400'
                    }
                  >
                    {connected ? '已连接' : '未连接'}
                  </span>
                </div>
                <h2 className="mt-8 text-[34px] font-semibold tracking-tight text-slate-900 dark:text-slate-50">{channel.name}</h2>
                <p className="mt-4 text-[15px] leading-8 text-slate-500 dark:text-slate-400">{channel.description}</p>
                <Button
                  type="button"
                  variant="outline"
                  className="mt-10 rounded-full border-orange-200 bg-orange-50 px-5 text-orange-800 hover:bg-orange-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700"
                  onClick={() => {
                    setSelectedChannelType(channel.type);
                    setShowConfigModal(true);
                  }}
                >
                  连接
                </Button>
              </article>
            );
          })}
        </div>
      </section>

      {showConfigModal && selectedChannelType && (
        <ChannelConfigModal
          initialSelectedType={selectedChannelType}
          onClose={() => {
            setShowConfigModal(false);
            setSelectedChannelType(null);
          }}
          onChannelSaved={() => {
            setShowConfigModal(false);
            setSelectedChannelType(null);
          }}
        />
      )}
    </div>
  );
}
