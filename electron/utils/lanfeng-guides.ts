import { join } from 'node:path';
import { getResourcesDir } from './paths';

export type LanfengGuideChannel = 'dingtalk' | 'feishu';

const GUIDE_FILE_BY_CHANNEL: Record<LanfengGuideChannel, string> = {
  dingtalk: 'lanfeng-dingtalk-guide.html',
  feishu: 'lanfeng-feishu-guide.html',
};

export function isLanfengGuideChannel(value: string): value is LanfengGuideChannel {
  return value === 'dingtalk' || value === 'feishu';
}

export function resolveLanfengGuidePath(channel: LanfengGuideChannel): string {
  return join(getResourcesDir(), 'webpage', 'config', GUIDE_FILE_BY_CHANNEL[channel]);
}

