import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { Chat } from '@/pages/Chat';

const { chatState, gatewayState, agentsState, hostApiFetchMock, navigateMock } = vi.hoisted(() => ({
  chatState: {
    messages: [] as Array<Record<string, unknown>>,
    currentSessionKey: 'agent:main:main',
    loading: false,
    sending: false,
    error: null as string | null,
    showThinking: true,
    streamingMessage: null as unknown,
    streamingTools: [] as unknown[],
    pendingFinal: false,
    sendMessage: vi.fn(),
    abortRun: vi.fn(),
    clearError: vi.fn(),
    cleanupEmptySession: vi.fn(),
  },
  gatewayState: {
    status: { state: 'running', port: 18789 },
  },
  agentsState: {
    fetchAgents: vi.fn(),
  },
  hostApiFetchMock: vi.fn(),
  navigateMock: vi.fn(),
}));

vi.mock('@/stores/chat', () => ({
  useChatStore: (selector: (state: typeof chatState) => unknown) => selector(chatState),
}));

vi.mock('@/stores/gateway', () => ({
  useGatewayStore: (selector: (state: typeof gatewayState) => unknown) => selector(gatewayState),
}));

vi.mock('@/stores/agents', () => ({
  useAgentsStore: (selector: (state: typeof agentsState) => unknown) => selector(agentsState),
}));

vi.mock('@/lib/host-api', () => ({
  hostApiFetch: (...args: unknown[]) => hostApiFetchMock(...args),
}));

vi.mock('@/hooks/use-stick-to-bottom-instant', () => ({
  useStickToBottomInstant: () => ({
    contentRef: { current: null },
    scrollRef: { current: null },
  }),
}));

vi.mock('@/hooks/use-min-loading', () => ({
  useMinLoading: () => false,
}));

vi.mock('@/pages/Chat/ChatToolbar', () => ({
  ChatToolbar: () => <div data-testid="chat-toolbar" />,
}));

vi.mock('@/pages/Chat/ChatMessage', () => ({
  ChatMessage: () => <div data-testid="chat-message" />,
}));

vi.mock('@/components/common/LoadingSpinner', () => ({
  LoadingSpinner: () => <div data-testid="loading-spinner" />,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => {
      switch (key) {
        case 'composer.send':
          return 'Send';
        case 'composer.stop':
          return 'Stop';
        case 'composer.attachFiles':
          return 'Attach files';
        case 'composer.pickAgent':
          return 'Choose agent';
        case 'composer.clearTarget':
          return 'Clear target agent';
        case 'composer.gatewayDisconnectedPlaceholder':
          return 'Gateway not connected...';
        case 'composer.gatewayConnected':
          return 'connected';
        default:
          return key;
      }
    },
  }),
}));

vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => navigateMock,
  };
});

describe('Chat page workbench material metadata', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    chatState.messages = [];
    chatState.sendMessage.mockResolvedValue(undefined);
    hostApiFetchMock.mockResolvedValue({
      researchContext: {
        activeExcelContext: null,
        activeMaterials: [
          {
            id: 'mat-1',
            name: 'notes.md',
            size: 128,
            localPath: '/tmp/notes.md',
            addedAt: '2026-04-12T00:00:00.000Z',
          },
        ],
      },
    });
  });

  it('injects active learning materials into the first send metadata', async () => {
    render(
      <MemoryRouter initialEntries={['/chat?new=1']}>
        <Chat />
      </MemoryRouter>,
    );

    await waitFor(() => {
      expect(hostApiFetchMock).toHaveBeenCalledWith('/api/workbench/runtime');
    });

    fireEvent.change(screen.getByRole('textbox'), {
      target: { value: 'Analyze current materials' },
    });
    fireEvent.click(screen.getByTitle('Send'));

    await waitFor(() => {
      expect(chatState.sendMessage).toHaveBeenCalledWith(
        'Analyze current materials',
        undefined,
        null,
        expect.objectContaining({
          metadata: expect.objectContaining({
            learningMaterials: [
              expect.objectContaining({
                id: 'mat-1',
                name: 'notes.md',
                localPath: '/tmp/notes.md',
              }),
            ],
          }),
        }),
      );
    });
  });
});
