import { useEffect, useMemo, useState } from 'react';
import { ExternalLink, RefreshCw } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { hostApiFetch } from '@/lib/host-api';
import { toUserMessage } from '@/lib/api-client';

type LanfengFinancialConfig = {
  url: string;
  headers: Record<string, string>;
  requestTimeoutMs: number;
  defaultSessionId: string;
};

type LanfengFinancialConfigResponse = {
  success: boolean;
  config: LanfengFinancialConfig;
};

type LanfengFinancialConfigForm = {
  url: string;
  headersText: string;
  requestTimeoutMs: string;
  defaultSessionId: string;
};

export interface WindConfigPanelProps {
  description: string;
  testIdPrefix: string;
  title: string;
}

function serializeLanfengHeaders(headers: Record<string, string>): string {
  if (Object.keys(headers).length === 0) return '';
  return JSON.stringify(headers, null, 2);
}

function toLanfengFinancialConfigForm(config: LanfengFinancialConfig): LanfengFinancialConfigForm {
  return {
    url: config.url,
    headersText: serializeLanfengHeaders(config.headers),
    requestTimeoutMs: String(config.requestTimeoutMs),
    defaultSessionId: config.defaultSessionId,
  };
}

export function WindConfigPanel({ description, testIdPrefix, title }: WindConfigPanelProps) {
  const { t } = useTranslation('settings');
  const [form, setForm] = useState<LanfengFinancialConfigForm>({
    url: '',
    headersText: '',
    requestTimeoutMs: '',
    defaultSessionId: '',
  });
  const [savedForm, setSavedForm] = useState<LanfengFinancialConfigForm | null>(null);
  const [loadingConfig, setLoadingConfig] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);

  const loadLanfengFinancialConfig = async () => {
    setLoadingConfig(true);
    try {
      const result = await hostApiFetch<LanfengFinancialConfigResponse>('/api/app/lanfeng-financial-config');
      const nextForm = toLanfengFinancialConfigForm(result.config);
      setForm(nextForm);
      setSavedForm(nextForm);
    } catch (error) {
      toast.error(`Failed to load connector config: ${toUserMessage(error)}`);
    } finally {
      setLoadingConfig(false);
    }
  };

  useEffect(() => {
    if (savedForm) return;
    void loadLanfengFinancialConfig();
  }, [savedForm]);

  const openLanfengGuide = async (channel: 'dingtalk' | 'feishu') => {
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
  };

  const handleSaveLanfengFinancialConfig = async () => {
    let parsedHeaders: Record<string, string> = {};
    if (form.headersText.trim()) {
      try {
        const parsed = JSON.parse(form.headersText);
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          throw new Error('Headers must be a JSON object.');
        }
        for (const [key, value] of Object.entries(parsed)) {
          if (typeof value !== 'string') {
            throw new Error(`Header "${key}" must be a string.`);
          }
          parsedHeaders[key] = value;
        }
      } catch (error) {
        toast.error(error instanceof Error ? error.message : 'Headers JSON is invalid.');
        return;
      }
    }

    const timeoutValue = Number.parseInt(form.requestTimeoutMs.trim(), 10);
    if (!Number.isFinite(timeoutValue) || timeoutValue < 1000) {
      toast.error('Request timeout must be at least 1000 ms.');
      return;
    }

    setSavingConfig(true);
    try {
      const result = await hostApiFetch<LanfengFinancialConfigResponse>('/api/app/lanfeng-financial-config', {
        method: 'POST',
        body: JSON.stringify({
          url: form.url.trim(),
          headers: parsedHeaders,
          requestTimeoutMs: timeoutValue,
          defaultSessionId: form.defaultSessionId.trim(),
        }),
      });
      const nextForm = toLanfengFinancialConfigForm(result.config);
      setForm(nextForm);
      setSavedForm(nextForm);
      toast.success('Research connector config saved.');
    } catch (error) {
      toast.error(`Failed to save connector config: ${toUserMessage(error)}`);
    } finally {
      setSavingConfig(false);
    }
  };

  const lanfengConfigDirty = useMemo(() => {
    if (!savedForm) return false;
    return (
      form.url !== savedForm.url
      || form.headersText !== savedForm.headersText
      || form.requestTimeoutMs !== savedForm.requestTimeoutMs
      || form.defaultSessionId !== savedForm.defaultSessionId
    );
  }, [form, savedForm]);

  return (
    <div className="space-y-4" data-testid={`${testIdPrefix}-section`}>
      <div className="flex items-center justify-between gap-3">
        <div>
          <Label className="text-[14px] font-medium text-foreground/80">{title}</Label>
          <p className="text-[13px] text-muted-foreground">
            {description}
          </p>
        </div>
        <div className="flex gap-2">
          <Button
            type="button"
            variant="outline"
            onClick={() => void openLanfengGuide('feishu')}
            className="rounded-xl h-10 px-4 bg-transparent border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            {t('developer.feishuGuide')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={() => void openLanfengGuide('dingtalk')}
            className="rounded-xl h-10 px-4 bg-transparent border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
          >
            <ExternalLink className="h-4 w-4 mr-2" />
            {t('developer.dingtalkGuide')}
          </Button>
        </div>
      </div>

      <div className="flex items-center gap-4">
        <Button
          type="button"
          variant="outline"
          onClick={() => void loadLanfengFinancialConfig()}
          disabled={loadingConfig}
          className="rounded-xl h-10 px-5 bg-transparent border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
        >
          <RefreshCw className={`h-4 w-4 mr-2${loadingConfig ? ' animate-spin' : ''}`} />
          {loadingConfig ? t('common:status.loading') : t('common:actions.load')}
        </Button>
        <Button
          type="button"
          variant="outline"
          onClick={() => void handleSaveLanfengFinancialConfig()}
          disabled={savingConfig || !lanfengConfigDirty}
          data-testid={`${testIdPrefix}-save-button`}
          className="rounded-xl h-10 px-5 bg-transparent border-black/10 dark:border-white/10 hover:bg-black/5 dark:hover:bg-white/5"
        >
          <RefreshCw className={`h-4 w-4 mr-2${savingConfig ? ' animate-spin' : ''}`} />
          {savingConfig ? t('common:status.saving') : t('common:actions.save')}
        </Button>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${testIdPrefix}-workflow-url`} className="text-[13px] text-foreground/80">{t('developer.lanfengWorkflowUrl')}</Label>
          <Input
            id={`${testIdPrefix}-workflow-url`}
            value={form.url}
            onChange={(event) => setForm((prev) => ({ ...prev, url: event.target.value }))}
            placeholder="https://wx.wind.com.cn/agentweb/v1/workflows/run"
            data-testid={`${testIdPrefix}-url-input`}
            className="h-10 rounded-xl bg-black/5 dark:bg-white/5 border-transparent font-mono text-[13px]"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${testIdPrefix}-timeout`} className="text-[13px] text-foreground/80">{t('developer.lanfengTimeout')}</Label>
          <Input
            id={`${testIdPrefix}-timeout`}
            value={form.requestTimeoutMs}
            onChange={(event) => setForm((prev) => ({ ...prev, requestTimeoutMs: event.target.value }))}
            placeholder="30000"
            data-testid={`${testIdPrefix}-timeout-input`}
            className="h-10 rounded-xl bg-black/5 dark:bg-white/5 border-transparent font-mono text-[13px]"
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor={`${testIdPrefix}-session-id`} className="text-[13px] text-foreground/80">{t('developer.lanfengDefaultSessionId')}</Label>
          <Input
            id={`${testIdPrefix}-session-id`}
            value={form.defaultSessionId}
            onChange={(event) => setForm((prev) => ({ ...prev, defaultSessionId: event.target.value }))}
            placeholder={t('developer.lanfengDefaultSessionIdPlaceholder')}
            data-testid={`${testIdPrefix}-session-input`}
            className="h-10 rounded-xl bg-black/5 dark:bg-white/5 border-transparent font-mono text-[13px]"
          />
        </div>

        <div className="space-y-2 sm:col-span-2">
          <Label htmlFor={`${testIdPrefix}-headers`} className="text-[13px] text-foreground/80">{t('developer.lanfengHeaders')}</Label>
          <Textarea
            id={`${testIdPrefix}-headers`}
            value={form.headersText}
            onChange={(event) => setForm((prev) => ({ ...prev, headersText: event.target.value }))}
            placeholder={t('developer.lanfengHeadersPlaceholder')}
            data-testid={`${testIdPrefix}-headers-input`}
            className="min-h-32 rounded-2xl bg-black/5 dark:bg-white/5 border-transparent font-mono text-[13px]"
          />
          <p className="text-[11px] text-muted-foreground">
            {t('developer.lanfengHeadersHelp')}
          </p>
        </div>
      </div>
    </div>
  );
}

export default WindConfigPanel;



