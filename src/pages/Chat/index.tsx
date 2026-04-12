/**
 * Chat Page
 * Native React implementation communicating with OpenClaw Gateway
 * via gateway:rpc IPC. Session selector, thinking toggle, and refresh
 * are in the toolbar; messages render with markdown + streaming.
 */
import { useEffect, useState } from 'react';
import { AlertCircle, Loader2, Sparkles, Table2, X } from 'lucide-react';
import { useChatStore, type RawMessage } from '@/stores/chat';
import { useGatewayStore } from '@/stores/gateway';
import { useAgentsStore } from '@/stores/agents';
import { LoadingSpinner } from '@/components/common/LoadingSpinner';
import { ChatMessage } from './ChatMessage';
import { ChatInput } from './ChatInput';
import { ChatToolbar } from './ChatToolbar';
import { extractImages, extractText, extractThinking, extractToolUse } from './message-utils';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { useStickToBottomInstant } from '@/hooks/use-stick-to-bottom-instant';
import { useMinLoading } from '@/hooks/use-min-loading';
import { hostApiFetch } from '@/lib/host-api';
import type { ChatSendOptions } from '@/stores/chat/types';
import type { ExcelChatContext, WorkbenchRuntimePayload } from '@/types/workbench';
import type { LearningMaterial } from '@/lib/host-api';
import { useLocation, useNavigate } from 'react-router-dom';

export function Chat() {
  const { t } = useTranslation('chat');
  const location = useLocation();
  const navigate = useNavigate();
  const gatewayStatus = useGatewayStore((s) => s.status);
  const isGatewayRunning = gatewayStatus.state === 'running';

  const messages = useChatStore((s) => s.messages);
  const currentSessionKey = useChatStore((s) => s.currentSessionKey);
  const loading = useChatStore((s) => s.loading);
  const sending = useChatStore((s) => s.sending);
  const error = useChatStore((s) => s.error);
  const showThinking = useChatStore((s) => s.showThinking);
  const streamingMessage = useChatStore((s) => s.streamingMessage);
  const streamingTools = useChatStore((s) => s.streamingTools);
  const pendingFinal = useChatStore((s) => s.pendingFinal);
  const sendMessage = useChatStore((s) => s.sendMessage);
  const abortRun = useChatStore((s) => s.abortRun);
  const clearError = useChatStore((s) => s.clearError);
  const fetchAgents = useAgentsStore((s) => s.fetchAgents);

  const cleanupEmptySession = useChatStore((s) => s.cleanupEmptySession);

  const [streamingTimestamp, setStreamingTimestamp] = useState<number>(0);
  const [excelContext, setExcelContext] = useState<ExcelChatContext | null>(null);
  const [activeMaterials, setActiveMaterials] = useState<LearningMaterial[]>([]);
  const minLoading = useMinLoading(loading && messages.length > 0);
  const { contentRef, scrollRef } = useStickToBottomInstant(currentSessionKey);

  // Load data when gateway is running.
  // When the store already holds messages for this session (i.e. the user
  // is navigating *back* to Chat), use quiet mode so the existing messages
  // stay visible while fresh data loads in the background.  This avoids
  // an unnecessary messages → spinner → messages flicker.
  useEffect(() => {
    return () => {
      // If the user navigates away without sending any messages, remove the
      // empty session so it doesn't linger as a ghost entry in the sidebar.
      cleanupEmptySession();
    };
  }, [cleanupEmptySession]);

  useEffect(() => {
    void fetchAgents();
  }, [fetchAgents]);

  useEffect(() => {
    let cancelled = false;
    void hostApiFetch<WorkbenchRuntimePayload>('/api/workbench/runtime')
      .then((runtime) => {
        if (cancelled) {
          return;
        }
        const context = runtime.researchContext.activeExcelContext;
        setActiveMaterials(runtime.researchContext.activeMaterials ?? []);
        if (!context) {
          setExcelContext(null);
        } else {
          setExcelContext(context);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setExcelContext(null);
          setActiveMaterials([]);
        }
      });

    return () => {
      cancelled = true;
    };
  }, [location.search]);

  // Update timestamp when sending starts
  useEffect(() => {
    if (sending && streamingTimestamp === 0) {
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setStreamingTimestamp(Date.now() / 1000);
    } else if (!sending && streamingTimestamp !== 0) {
      setStreamingTimestamp(0);
    }
  }, [sending, streamingTimestamp]);

  // Gateway not running block has been completely removed so the UI always renders.

  const streamMsg = streamingMessage && typeof streamingMessage === 'object'
    ? streamingMessage as unknown as { role?: string; content?: unknown; timestamp?: number }
    : null;
  const streamText = streamMsg ? extractText(streamMsg) : (typeof streamingMessage === 'string' ? streamingMessage : '');
  const hasStreamText = streamText.trim().length > 0;
  const streamThinking = streamMsg ? extractThinking(streamMsg) : null;
  const hasStreamThinking = showThinking && !!streamThinking && streamThinking.trim().length > 0;
  const streamTools = streamMsg ? extractToolUse(streamMsg) : [];
  const hasStreamTools = streamTools.length > 0;
  const streamImages = streamMsg ? extractImages(streamMsg) : [];
  const hasStreamImages = streamImages.length > 0;
  const hasStreamToolStatus = streamingTools.length > 0;
  const shouldRenderStreaming = sending && (hasStreamText || hasStreamThinking || hasStreamTools || hasStreamImages || hasStreamToolStatus);
  const hasAnyStreamContent = hasStreamText || hasStreamThinking || hasStreamTools || hasStreamImages || hasStreamToolStatus;

  const isEmpty = messages.length === 0 && !sending;
  const shouldInjectExcelMetadata = !!excelContext && !messages.some((message) => message.role === 'user');
  const shouldInjectMaterialMetadata = activeMaterials.length > 0 && !messages.some((message) => message.role === 'user');

  const handleSend = (
    text: string,
    attachments?: Array<{
      fileName: string;
      mimeType: string;
      fileSize: number;
      stagedPath: string;
      preview: string | null;
    }>,
    targetAgentId?: string | null,
    options?: ChatSendOptions,
  ) => {
    const nextMetadata: Record<string, unknown> = {
      ...(options?.metadata ?? {}),
    };
    if (shouldInjectExcelMetadata) {
      nextMetadata.excelCompanion = excelContext;
    }
    if (shouldInjectMaterialMetadata) {
      nextMetadata.learningMaterials = activeMaterials.map((material) => ({
        id: material.id,
        name: material.name,
        size: material.size,
        localPath: material.localPath,
        addedAt: material.addedAt,
      }));
    }

    const mergedOptions: ChatSendOptions | undefined = Object.keys(nextMetadata).length > 0
      ? {
          ...options,
          metadata: nextMetadata,
        }
      : options;
    void sendMessage(text, attachments, targetAgentId, mergedOptions);
  };

  const dismissExcelContext = () => {
    const params = new URLSearchParams(location.search);
    params.delete('excel');
    navigate(
      {
        pathname: location.pathname,
        search: params.toString() ? `?${params.toString()}` : '',
      },
      { replace: true },
    );
    setExcelContext(null);
  };

  return (
    <div className={cn("relative flex flex-col -m-6 transition-colors duration-500 dark:bg-background")} style={{ height: 'calc(100vh - 2.5rem)' }}>
      {/* Toolbar */}
      <div className="flex shrink-0 items-center justify-end px-4 py-2">
        <ChatToolbar />
      </div>

      {excelContext ? (
        <div className="px-4 pb-2">
          <div
            data-testid="chat-excel-context-banner"
            className="mx-auto flex max-w-4xl items-start justify-between gap-4 rounded-2xl border border-emerald-200 bg-emerald-50/90 px-4 py-3 text-emerald-900 dark:border-emerald-900/60 dark:bg-emerald-950/30 dark:text-emerald-100"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-full bg-white/70 p-2 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
                <Table2 className="h-4 w-4" />
              </div>
              <div>
                <p className="text-sm font-semibold">当前 Excel 上下文</p>
                <p className="mt-1 text-sm leading-6">
                  {excelContext.fileName || excelContext.workbookName} / {excelContext.sheetName} / {excelContext.totalRows} 行 / {excelContext.totalColumns} 列
                </p>
                <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-200/80">
                  来源：{excelContext.source === 'excel-addin' ? 'Excel Add-in' : 'Desktop 文件导入'}
                  {excelContext.selection?.kind ? ` · 选择类型：${excelContext.selection.kind}` : ''}
                </p>
                <p className="mt-1 text-xs text-emerald-700/80 dark:text-emerald-200/80">
                  {shouldInjectExcelMetadata
                    ? '首条消息会附带这份本地 Excel 摘要作为分析上下文。'
                    : '当前工作台仍保持这份本地 Excel 上下文，可继续围绕它追问。'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={dismissExcelContext}
              className="rounded-full p-1 text-emerald-700/80 transition hover:bg-emerald-100 hover:text-emerald-900 dark:text-emerald-200/80 dark:hover:bg-emerald-900/40 dark:hover:text-emerald-50"
              aria-label="Dismiss Excel context"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      ) : null}

      {activeMaterials.length > 0 ? (
        <div className="px-4 pb-2">
          <div
            data-testid="chat-material-context-banner"
            className="mx-auto flex max-w-4xl items-start justify-between gap-4 rounded-2xl border border-sky-200 bg-sky-50/90 px-4 py-3 text-sky-900 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100"
          >
            <div>
              <p className="text-sm font-semibold">当前研究资料</p>
              <p className="mt-1 text-sm leading-6">
                本次工作台已激活 {activeMaterials.length} 份资料：{activeMaterials.map((material) => material.name).join('、')}
              </p>
              <p className="mt-1 text-xs text-sky-700/80 dark:text-sky-200/80">
                首条消息会附带这批资料的 metadata，后续对话也会持续显示当前工作台上下文。
              </p>
            </div>
          </div>
        </div>
      ) : null}

      {/* Messages Area */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-4">
        <div ref={contentRef} className="max-w-4xl mx-auto space-y-4">
          {isEmpty ? (
            <WelcomeScreen />
          ) : (
            <>
              {messages.map((msg, idx) => (
                <ChatMessage
                  key={msg.id || `msg-${idx}`}
                  message={msg}
                  showThinking={showThinking}
                />
              ))}

              {/* Streaming message */}
              {shouldRenderStreaming && (
                <ChatMessage
                  message={(streamMsg
                    ? {
                        ...(streamMsg as Record<string, unknown>),
                        role: (typeof streamMsg.role === 'string' ? streamMsg.role : 'assistant') as RawMessage['role'],
                        content: streamMsg.content ?? streamText,
                        timestamp: streamMsg.timestamp ?? streamingTimestamp,
                      }
                    : {
                        role: 'assistant',
                        content: streamText,
                        timestamp: streamingTimestamp,
                      }) as RawMessage}
                  showThinking={showThinking}
                  isStreaming
                  streamingTools={streamingTools}
                />
              )}

              {/* Activity indicator: waiting for next AI turn after tool execution */}
              {sending && pendingFinal && !shouldRenderStreaming && (
                <ActivityIndicator phase="tool_processing" />
              )}

              {/* Typing indicator when sending but no stream content yet */}
              {sending && !pendingFinal && !hasAnyStreamContent && (
                <TypingIndicator />
              )}
            </>
          )}
        </div>
      </div>

      {/* Error bar */}
      {error && (
        <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20">
          <div className="max-w-4xl mx-auto flex items-center justify-between">
            <p className="text-sm text-destructive flex items-center gap-2">
              <AlertCircle className="h-4 w-4" />
              {error}
            </p>
            <button
              onClick={clearError}
              className="text-xs text-destructive/60 hover:text-destructive underline"
            >
              {t('common:actions.dismiss')}
            </button>
          </div>
        </div>
      )}

      {/* Input Area */}
      <ChatInput
        onSend={handleSend}
        onStop={abortRun}
        disabled={!isGatewayRunning}
        sending={sending}
        isEmpty={isEmpty}
      />

      {/* Transparent loading overlay */}
      {minLoading && !sending && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-background/20 backdrop-blur-[1px] rounded-xl pointer-events-auto">
          <div className="bg-background shadow-lg rounded-full p-2.5 border border-border">
            <LoadingSpinner size="md" />
          </div>
        </div>
      )}
    </div>
  );
}

// ── Welcome Screen ──────────────────────────────────────────────

function WelcomeScreen() {
  const { t } = useTranslation('chat');
  const quickActions = [
    { key: 'askQuestions', label: t('welcome.askQuestions') },
    { key: 'creativeTasks', label: t('welcome.creativeTasks') },
    { key: 'brainstorming', label: t('welcome.brainstorming') },
  ];

  return (
    <div className="flex flex-col items-center justify-center text-center h-[60vh]">
      <h1 className="text-4xl md:text-5xl font-serif text-foreground/80 mb-8 font-normal tracking-tight" style={{ fontFamily: 'Georgia, Cambria, "Times New Roman", Times, serif' }}>
        {t('welcome.subtitle')}
      </h1>

      <div className="flex flex-wrap items-center justify-center gap-2.5 max-w-lg w-full">
        {quickActions.map(({ key, label }) => (
          <button 
            key={key}
            className="px-4 py-1.5 rounded-full border border-black/10 dark:border-white/10 text-[13px] font-medium text-foreground/70 hover:bg-black/5 dark:hover:bg-white/5 transition-colors bg-black/[0.02]"
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

// ── Typing Indicator ────────────────────────────────────────────

function TypingIndicator() {
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full mt-1 bg-black/5 dark:bg-white/5 text-foreground">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="bg-black/5 dark:bg-white/5 text-foreground rounded-2xl px-4 py-3">
        <div className="flex gap-1">
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
          <span className="w-2 h-2 bg-muted-foreground/50 rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
}

// ── Activity Indicator (shown between tool cycles) ─────────────

function ActivityIndicator({ phase }: { phase: 'tool_processing' }) {
  void phase;
  return (
    <div className="flex gap-3">
      <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full mt-1 bg-black/5 dark:bg-white/5 text-foreground">
        <Sparkles className="h-4 w-4" />
      </div>
      <div className="bg-black/5 dark:bg-white/5 text-foreground rounded-2xl px-4 py-3">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-3.5 w-3.5 animate-spin text-primary" />
          <span>Processing tool results…</span>
        </div>
      </div>
    </div>
  );
}

export default Chat;
