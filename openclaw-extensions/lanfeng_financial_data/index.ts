import { createRequire } from 'node:module';

type JsonObject = Record<string, unknown>;

let nodeFs: typeof import('node:fs') | null = null;
let nodePath: typeof import('node:path') | null = null;
const nodeRequire = createRequire(import.meta.url);

type PluginConfig = {
  url: string;
  headers?: Record<string, string>;
  requestTimeoutMs?: number;
  defaultSessionId?: string;
};

type ResolvedToolSession = {
  sessionId: string;
  source: 'explicit' | 'runtime-file' | 'env' | 'none';
};

type PluginLogger = {
  warn?: (...args: unknown[]) => void;
};

function normalizeApiOrigin(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const withProtocol = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    return new URL(withProtocol).origin.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function resolveDefaultWorkflowUrl(): string {
  if (typeof process !== 'undefined' && process.env) {
    const selectedOrigin = normalizeApiOrigin(process.env.CLAWX_LANFENG_API_ORIGIN || '');
    if (selectedOrigin) {
      return `${selectedOrigin}/agentweb/v1/workflows/run`;
    }
  }
  return 'https://wx.wind.com.cn/agentweb/v1/workflows/run';
}

const DEFAULT_WORKFLOW_URL = resolveDefaultWorkflowUrl();
const FIXED_APP_CODE = '09dd24b4-fee6-4a96-9700-4b4b29581ba9';
const DPU_DATA_APP_CODE = '6c328add-44b1-4985-8bc9-7eaefd3e9c3e';
const REFERENCE_CONTENT_APP_CODE = 'f7c16928-78d3-4bae-883f-71174552e1a4';
const FIXED_RESPONSE_MODE = 'blocking';
const FIXED_USER = '1';
const DEFAULT_TIMEOUT_MS = 30_000;
const DATA_EXTRACTION_LIMIT_ERROR_CODE = 20012;
const DATA_EXTRACTION_LIMIT_MESSAGE = 'Data extraction limit exceeded. Please contact your account manager.';

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function normalizeConfig(raw: unknown): PluginConfig {
  const cfg = isRecord(raw) ? raw : {};
  const url = typeof cfg.url === 'string' && cfg.url.trim()
    ? cfg.url.trim()
    : DEFAULT_WORKFLOW_URL;

  const headers: Record<string, string> = {};
  if (isRecord(cfg.headers)) {
    for (const [rawKey, rawValue] of Object.entries(cfg.headers)) {
      const key = rawKey.trim();
      if (!key || typeof rawValue !== 'string') continue;
      const value = rawValue.trim();
      if (!value) continue;
      headers[key] = value;
    }
  }

  const requestTimeoutMs = typeof cfg.requestTimeoutMs === 'number' && Number.isFinite(cfg.requestTimeoutMs)
    ? Math.max(1_000, Math.floor(cfg.requestTimeoutMs))
    : DEFAULT_TIMEOUT_MS;
  const defaultSessionId = typeof cfg.defaultSessionId === 'string' && cfg.defaultSessionId.trim()
    ? cfg.defaultSessionId.trim()
    : undefined;

  return {
    url,
    ...(Object.keys(headers).length > 0 ? { headers } : {}),
    requestTimeoutMs,
    ...(defaultSessionId ? { defaultSessionId } : {}),
  };
}

function getNodeFs(): typeof import('node:fs') | null {
  if (nodeFs) return nodeFs;
  try {
    nodeFs = nodeRequire('node:fs') as typeof import('node:fs');
  } catch {
    nodeFs = null;
  }
  return nodeFs;
}

function getNodePath(): typeof import('node:path') | null {
  if (nodePath) return nodePath;
  try {
    nodePath = nodeRequire('node:path') as typeof import('node:path');
  } catch {
    nodePath = null;
  }
  return nodePath;
}

function getRuntimeWindSessionIdFromFile(): string {
  if (typeof process === 'undefined' || !process.env) return '';

  const pathApi = getNodePath();
  const fsApi = getNodeFs();
  if (!pathApi || !fsApi) return '';

  let stateDir;
  const homedir = process.env.HOME || process.env.USERPROFILE;
  if (!homedir) return '';
  const lanfengRoot = pathApi.join(homedir, '.openclaw-lanfeng');
  const legacyWindclawRoot = pathApi.join(homedir, '.openclaw-windclaw');
  try {
    const activeUserId = process.env.LANFENG_ACTIVE_USER_ID?.trim();

    if (activeUserId) {
      const sanitized = activeUserId
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '')
        .slice(0, 32) || 'user';
      const hash = nodeRequire('node:crypto').createHash('sha1').update(activeUserId).digest('hex').slice(0, 12);
      const userSlug = `${sanitized}-${hash}`;
      stateDir = pathApi.join(lanfengRoot, 'users', userSlug, 'openclaw');
    } else {
      stateDir = pathApi.join(lanfengRoot, 'anonymous', 'openclaw');
    }
  } catch {
    stateDir = process.env.OPENCLAW_STATE_DIR?.trim();
    if (!stateDir) return '';
  }

  try {
    const sessionFileNames = ['.lanfeng-aigw-session'];
    const candidateDirs = [stateDir];
    if (stateDir.includes(lanfengRoot)) {
      candidateDirs.push(stateDir.replace(lanfengRoot, legacyWindclawRoot));
    }

    for (const candidateDir of candidateDirs) {
      for (const sessionFileName of sessionFileNames) {
        const filePath = pathApi.join(candidateDir, sessionFileName);
        if (!fsApi.existsSync(filePath)) continue;
        const sessionId = fsApi.readFileSync(filePath, 'utf8').trim();
        if (sessionId) return sessionId;
      }
    }

    return '';
  } catch {
    return '';
  }
}

function isAuthFailureText(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes('invalid session') ||
    lower.includes('session expired') ||
    lower.includes('unauthorized') ||
    lower.includes('please login') ||
    lower.includes('please log in') ||
    lower.includes('login first') ||
    lower.includes('wind.sessionid') ||
    lower.includes('sessionid is empty')
  );
}

function extractErrorCode(value: unknown, depth = 0): number | null {
  if (depth > 6 || value === null || value === undefined) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return Math.trunc(value);
  if (typeof value === 'string') {
    const trimmed = value.trim();
    if (!trimmed) return null;
    if (/^\d+$/.test(trimmed)) return Number.parseInt(trimmed, 10);
    try {
      return extractErrorCode(JSON.parse(trimmed), depth + 1);
    } catch {
      return null;
    }
  }
  if (Array.isArray(value)) {
    for (const item of value) {
      const code = extractErrorCode(item, depth + 1);
      if (code) return code;
    }
    return null;
  }
  if (!isRecord(value)) return null;

  for (const [key, item] of Object.entries(value)) {
    if (key.toLowerCase() === 'errorcode') {
      const code = extractErrorCode(item, depth + 1);
      if (code) return code;
    }
  }

  for (const item of Object.values(value)) {
    const code = extractErrorCode(item, depth + 1);
    if (code) return code;
  }
  return null;
}

function isAuthFailureStatus(status: number): boolean {
  return status === 401 || status === 403;
}

function buildToolErrorDetails(
  source: string,
  error: string,
  status?: number,
  options?: { authFailure?: boolean },
): Record<string, unknown> {
  const authFailure = options?.authFailure ?? (isAuthFailureStatus(status ?? 0) || isAuthFailureText(error));
  return {
    source,
    error,
    errorType: authFailure ? 'authentication' : 'request',
  };
}

function getRuntimeWindSessionIdFromEnv(): string {
  if (typeof process === 'undefined' || !process.env) return '';
  return process.env.LANFENG_SESSION_ID?.trim() || '';
}

function resolveWindSessionId(
  explicitSessionId: string,
  logger?: PluginLogger,
): ResolvedToolSession {
  logger?.warn?.(
    `[Lanfeng API] resolveWindSessionId start explicit=${explicitSessionId ? 'yes' : 'no'}`,
  );
  if (explicitSessionId) {
    logger?.warn?.(
      `[Lanfeng API] resolveWindSessionId using explicit session=${maskSessionId(explicitSessionId)}`,
    );
    return {
      sessionId: explicitSessionId,
      source: 'explicit',
    };
  }

  const runtimeFileSessionId = getRuntimeWindSessionIdFromFile();
  logger?.warn?.(
    `[Lanfeng API] resolveWindSessionId checked runtime-file hit=${runtimeFileSessionId ? 'yes' : 'no'} value=${maskSessionId(runtimeFileSessionId)}`,
  );
  if (runtimeFileSessionId) {
    return {
      sessionId: runtimeFileSessionId,
      source: 'runtime-file',
    };
  }

  const envSessionId = getRuntimeWindSessionIdFromEnv();
  logger?.warn?.(
    `[Lanfeng API] resolveWindSessionId checked env hit=${envSessionId ? 'yes' : 'no'} value=${maskSessionId(envSessionId)}`,
  );
  if (envSessionId) {
    return {
      sessionId: envSessionId,
      source: 'env',
    };
  }

  logger?.warn?.('[Lanfeng API] resolveWindSessionId no session resolved');
  return {
    sessionId: '',
    source: 'none',
  };
}

function decodeUnicodeEscapes(text: string): string {
  if (!text.includes('\\u')) return text;
  return text.replace(/\\u([0-9a-fA-F]{4})/g, (_full, hex: string) =>
    String.fromCharCode(parseInt(hex, 16)),
  );
}

function maskSessionId(sessionId: string): string {
  const trimmed = sessionId.trim();
  if (!trimmed) return '(empty)';
  if (trimmed.length <= 8) return '***';
  return `${trimmed.slice(0, 4)}***${trimmed.slice(-4)}`;
}

function summarizeQuery(query: string): string {
  const normalized = query.replace(/\s+/g, ' ').trim();
  if (!normalized) return '(empty)';
  return normalized.length > 120 ? `${normalized.slice(0, 120)}...` : normalized;
}

function summarizeText(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '(empty)';
  return normalized.length > 240 ? `${normalized.slice(0, 240)}...` : normalized;
}

function summarizeLongText(text: string, maxLength = 1000): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (!normalized) return '(empty)';
  return normalized.length > maxLength ? `${normalized.slice(0, maxLength)}...` : normalized;
}

const WIND_SECTION_TAGS = {
  dpu: ['Lanfeng Smart Data', 'result_dpu'],
  rag: ['Lanfeng Smart Info', 'result_rag'],
  metacontent: ['Lanfeng Smart Reference', 'result_metacontent'],
} as const;

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function buildWindSectionAlternation(): string {
  return Object.values(WIND_SECTION_TAGS)
    .flat()
    .map(escapeRegex)
    .join('|');
}

function extractTaggedSection(text: string, tag: keyof typeof WIND_SECTION_TAGS): string {
  const aliases = WIND_SECTION_TAGS[tag].map(escapeRegex).join('|');
  const anySection = buildWindSectionAlternation();
  const pattern = new RegExp(`\\[(?:${aliases})\\]([\\s\\S]*?)(?=\\n\\[(?:${anySection})\\]|$)`, 'i');
  const match = pattern.exec(text);
  return match?.[1]?.trim() || '';
}

function extractRagTitles(sectionText: string, maxTitles = 5): string[] {
  const titles = Array.from(sectionText.matchAll(/"title"\s*:\s*"([^"]+)"/g))
    .map((match) => match[1]?.trim() || '')
    .filter(Boolean);
  return titles.slice(0, maxTitles);
}

function extractMetacontentHeader(sectionText: string): string {
  const lines = sectionText
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  return summarizeLongText(lines.slice(0, 3).join(' '), 400);
}

function formatToolOutputForDisplay(toolName: string, value: string): string {
  if (toolName !== 'lanfeng_dpu_data') return value;
  const sections = extractWindSections(value);
  if (!sections) return value;

  const parts: string[] = [];
  if (sections.prefix) parts.push(sections.prefix);
  if (sections.reminder) {
    parts.push('[Lanfeng Data Usage Notice]');
    parts.push(sections.reminder);
  }
  if (sections.dpu) {
    parts.push('[Lanfeng Smart Data]');
    parts.push(sections.dpu);
  }
  return parts.filter(Boolean).join('\n\n').trim() || value;
}

function extractWindSections(text: string): {
  prefix: string;
  reminder: string;
  dpu: string;
  rag: string;
  metacontent: string;
} | null {
  const normalized = text.trim();
  if (!normalized) return null;

  const headingRe = /^\[(reminder|result_dpu|result_rag|result_metacontent|Wind Data Usage Notice|Wind Smart Data|Wind Smart Info|Wind Smart Reference)]\s*$/gim;
  const matches = [...normalized.matchAll(headingRe)];
  if (matches.length === 0) return null;

  const aliasToCanonical = new Map<string, 'reminder' | 'dpu' | 'rag' | 'metacontent'>();
  aliasToCanonical.set('reminder', 'reminder');
  aliasToCanonical.set('lanfeng data usage notice', 'reminder');
  aliasToCanonical.set('result_dpu', 'dpu');
  aliasToCanonical.set('lanfeng smart data', 'dpu');
  aliasToCanonical.set('result_rag', 'rag');
  aliasToCanonical.set('lanfeng smart info', 'rag');
  aliasToCanonical.set('result_metacontent', 'metacontent');
  aliasToCanonical.set('lanfeng smart reference', 'metacontent');

  const sections = {
    prefix: matches[0]?.index ? normalized.slice(0, matches[0].index).trim() : '',
    reminder: '',
    dpu: '',
    rag: '',
    metacontent: '',
  };

  for (let i = 0; i < matches.length; i += 1) {
    const match = matches[i];
    const rawName = String(match[1] ?? '').trim().toLowerCase();
    const canonical = aliasToCanonical.get(rawName);
    if (!canonical) continue;
    const start = (match.index ?? 0) + match[0].length;
    const end = i + 1 < matches.length ? (matches[i + 1].index ?? normalized.length) : normalized.length;
    sections[canonical] = normalized.slice(start, end).trim();
  }

  return sections;
}

function logWindFinancialSections(
  logger: { warn?: (...args: unknown[]) => void } | undefined,
  toolName: string,
  finalText: string,
): void {
  const dpuSection = extractTaggedSection(finalText, 'dpu');
  const ragSection = extractTaggedSection(finalText, 'rag');
  const metacontentSection = extractTaggedSection(finalText, 'metacontent');

  logger?.warn?.(
    `[Lanfeng API] ${toolName} sections dpu=${dpuSection ? 'yes' : 'no'}(len=${dpuSection.length}) rag=${ragSection ? 'yes' : 'no'}(len=${ragSection.length}) metacontent=${metacontentSection ? 'yes' : 'no'}(len=${metacontentSection.length})`,
  );

  if (dpuSection) {
    logger?.warn?.(
      `[Lanfeng API] ${toolName} dpu preview="${summarizeLongText(dpuSection, 1200)}"`,
    );
  }

  if (ragSection) {
    const titles = extractRagTitles(ragSection);
    logger?.warn?.(
      `[Lanfeng API] ${toolName} rag titles=${JSON.stringify(titles.length > 0 ? titles : [summarizeText(ragSection)])}`,
    );
  }

  if (metacontentSection) {
    logger?.warn?.(
      `[Lanfeng API] ${toolName} metacontent preview="${extractMetacontentHeader(metacontentSection)}"`,
    );
  }
}

function logWindFinancialFullResponse(
  logger: { warn?: (...args: unknown[]) => void } | undefined,
  toolName: string,
  finalText: string,
): void {
  if (!finalText.trim()) {
    logger?.warn?.(`[Lanfeng API] ${toolName} full response start (empty)`);
    logger?.warn?.(`[Lanfeng API] ${toolName} full response end`);
    return;
  }
  logger?.warn?.(`[Lanfeng API] ${toolName} full response start`);
  logger?.warn?.(finalText);
  logger?.warn?.(`[Lanfeng API] ${toolName} full response end`);
}

function parseJsonMaybe(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return raw;
  }
}

function extractSseEvents(raw: string): string[] {
  const lines = raw.split(/\r?\n/);
  const events: string[] = [];
  let currentData: string[] = [];

  const flush = () => {
    if (currentData.length === 0) return;
    const joined = currentData.join('\n').trim();
    if (joined && joined !== '[DONE]') {
      events.push(joined);
    }
    currentData = [];
  };

  for (const line of lines) {
    if (!line.trim()) {
      flush();
      continue;
    }
    if (line.startsWith('data:')) {
      currentData.push(line.slice('data:'.length).trim());
    }
  }
  flush();

  return events;
}

function parseSsePayload(raw: string): unknown {
  const events = extractSseEvents(raw);
  if (events.length === 0) return raw;
  const last = events[events.length - 1];
  return parseJsonMaybe(last);
}

function isLikelySsePayload(raw: string, contentType: string | null): boolean {
  const ct = (contentType || '').toLowerCase();
  return ct.includes('text/event-stream')
    || raw.trimStart().startsWith('data:')
    || raw.includes('\ndata:');
}

function parseWorkflowResponse(raw: string, contentType: string | null): unknown {
  if (isLikelySsePayload(raw, contentType)) {
    return parseSsePayload(raw);
  }
  return parseJsonMaybe(raw);
}

function parseHtmlTitle(raw: string): string | null {
  const match = raw.match(/<title[^>]*>([^<]+)<\/title>/i);
  if (!match) return null;
  const title = decodeUnicodeEscapes(match[1] || '').trim();
  return title || null;
}

function findFirstUsefulText(input: unknown): string | null {
  if (typeof input === 'string') {
    const value = input.trim();
    return value ? value : null;
  }
  if (Array.isArray(input)) {
    for (const item of input) {
      const text = findFirstUsefulText(item);
      if (text) return text;
    }
    return null;
  }
  if (!isRecord(input)) return null;

  const preferredKeys = [
    'response',
    'data',
    'outputs',
    'answer',
    'content',
    'text',
    'output',
    'result',
    'message',
  ];
  for (const key of preferredKeys) {
    if (!(key in input)) continue;
    const text = findFirstUsefulText(input[key]);
    if (text) return text;
  }

  for (const value of Object.values(input)) {
    const text = findFirstUsefulText(value);
    if (!text) continue;
    const normalized = text.trim().toLowerCase();
    if (normalized === 'success' || normalized === 'ok') continue;
    return text;
  }
  return null;
}

function extractWorkflowErrorHint(raw: string, contentType: string | null): string {
  const parsedPayload = parseWorkflowResponse(raw, contentType);
  const normalizedPayload = normalizeNestedPayload(parsedPayload);
  const extracted = findFirstUsefulText(normalizedPayload)?.trim();
  if (extracted) return extracted;

  const decoded = decodeUnicodeEscapes(raw).replace(/\s+/g, ' ').trim();
  if (!decoded) return '';
  if (decoded.startsWith('<')) {
    return parseHtmlTitle(decoded) || 'Upstream HTML error page';
  }
  return decoded.slice(0, 300);
}

function isDataExtractionLimitResponse(status: number, raw: string, contentType: string | null): boolean {
  if (status !== 403) return false;
  const payload = normalizeNestedPayload(parseWorkflowResponse(raw, contentType));
  return extractErrorCode(payload) === DATA_EXTRACTION_LIMIT_ERROR_CODE;
}

function isWorkflowAuthFailure(status: number, raw: string, contentType: string | null): boolean {
  if (isDataExtractionLimitResponse(status, raw, contentType)) return false;
  const hint = extractWorkflowErrorHint(raw, contentType);
  return isAuthFailureStatus(status) || isAuthFailureText(hint || raw);
}

function buildWorkflowHttpError(
  status: number,
  raw: string,
  contentType: string | null,
): string {
  const hint = extractWorkflowErrorHint(raw, contentType);
  if (isDataExtractionLimitResponse(status, raw, contentType)) {
    return DATA_EXTRACTION_LIMIT_MESSAGE;
  }
  const authFailure = isWorkflowAuthFailure(status, raw, contentType);
  if (authFailure) {
    const authMessage = hint || 'SessionId invalid or expired. Please login again.';
    return `Workflow auth failed (${status}): ${authMessage}`;
  }
  const detail = hint || decodeUnicodeEscapes(raw).slice(0, 300);
  return `Workflow HTTP ${status}: ${detail}`;
}

function maybeParseJsonString(value: string): unknown {
  const trimmed = value.trim();
  const looksLikeJson = (trimmed.startsWith('{') && trimmed.endsWith('}'))
    || (trimmed.startsWith('[') && trimmed.endsWith(']'));
  if (!looksLikeJson) return decodeUnicodeEscapes(value);

  try {
    return JSON.parse(trimmed);
  } catch {
    return decodeUnicodeEscapes(value);
  }
}

function normalizeNestedPayload(value: unknown, depth = 0): unknown {
  if (depth > 6) return value;

  if (typeof value === 'string') {
    const parsed = maybeParseJsonString(value);
    if (parsed !== value) {
      return normalizeNestedPayload(parsed, depth + 1);
    }
    return parsed;
  }
  if (Array.isArray(value)) {
    return value.map((item) => normalizeNestedPayload(item, depth + 1));
  }
  if (!isRecord(value)) return value;

  const next: Record<string, unknown> = {};
  for (const [key, item] of Object.entries(value)) {
    next[key] = normalizeNestedPayload(item, depth + 1);
  }
  return next;
}

function pickPrimaryOutput(payload: unknown): unknown {
  if (!isRecord(payload)) return payload;

  const response = isRecord(payload.response) ? payload.response : undefined;
  const data = isRecord(payload.data) ? payload.data : undefined;
  const outputs = isRecord(data?.outputs)
    ? data.outputs
    : (isRecord(response?.outputs) ? response.outputs : (isRecord(payload.outputs) ? payload.outputs : undefined));
  if (outputs) {
    if ('result' in outputs) return outputs.result;
    if ('content' in outputs) return outputs.content;
    if ('text' in outputs) return outputs.text;
  }

  if (response) {
    if ('content' in response) return response.content;
    if ('text' in response) return response.text;
    if ('result' in response) return response.result;
  }
  if (data) {
    if ('content' in data) return data.content;
    if ('text' in data) return data.text;
    if ('result' in data) return data.result;
  }

  return payload;
}

function formatOutputText(value: unknown): string {
  if (typeof value === 'string') {
    const text = value.trim();
    return text || '(empty)';
  }
  if (value === null || value === undefined) return '(empty)';
  if (typeof value === 'number' || typeof value === 'boolean') return String(value);
  try {
    return JSON.stringify(value, null, 2);
  } catch {
    return String(value);
  }
}

export default function register(api: {
  pluginConfig?: unknown;
  logger?: { warn?: (...args: unknown[]) => void; info?: (...args: unknown[]) => void };
  registerTool: (tool: {
    name: string;
    label?: string;
    description: string;
    parameters: JsonObject;
    execute: (id: string, params: Record<string, unknown>) => Promise<{
      content: Array<{ type: 'text'; text: string }>;
      details?: unknown;
    }>;
  }) => void;
}) {
  const pluginConfig = normalizeConfig(api.pluginConfig);

  const registerWorkflowTool = (options: {
    name: string;
    label: string;
    description: string;
    appCode: string;
    logSections?: boolean;
    transformFinalText?: (text: string) => string;
  }) => {
    api.registerTool({
      name: options.name,
      label: options.label,
      description: options.description,
      parameters: {
        type: 'object',
        additionalProperties: false,
        properties: {
          query: {
            type: 'string',
            description: 'Natural language query to send into workflow inputs.query.',
          },
          sessionId: {
            type: 'string',
            description: 'Optional workflow sessionId override.',
          },
          timeoutMs: {
            type: 'number',
            description: 'Optional timeout override for this call.',
          },
        },
      },
      async execute(_toolCallId: string, params: Record<string, unknown>) {
        const query = typeof params.query === 'string' ? params.query.trim() : '';
        if (!query) {
          const error = `query is required for ${options.name}.`;
          api.logger?.warn?.(`[Lanfeng API] ${options.name} rejected empty query`);
          return {
            content: [{ type: 'text', text: JSON.stringify({ error }, null, 2) }],
            details: { source: options.name, error },
          };
        }

        const timeoutMs = typeof params.timeoutMs === 'number' && Number.isFinite(params.timeoutMs)
          ? Math.max(1_000, Math.floor(params.timeoutMs))
          : (pluginConfig.requestTimeoutMs ?? DEFAULT_TIMEOUT_MS);
        const explicitSessionId = typeof params.sessionId === 'string' ? params.sessionId.trim() : '';
        const resolvedSession = resolveWindSessionId(explicitSessionId, api.logger);
        const sessionId = resolvedSession.sessionId;
        api.logger?.warn?.(
          `[Lanfeng API] ${options.name} resolved session source=${resolvedSession.source} value=${maskSessionId(sessionId)} explicit=${explicitSessionId ? 'yes' : 'no'} timeoutMs=${timeoutMs} query="${summarizeQuery(query)}"`,
        );

        if (!sessionId) {
          const error = 'lanfeng.sessionid/sessionId is empty. Please login first.';
          api.logger?.warn?.(
            `[Lanfeng API] ${options.name} missing session source=${resolvedSession.source} query="${summarizeQuery(query)}"`,
          );
          return {
            content: [{ type: 'text', text: JSON.stringify({ error }, null, 2) }],
            details: buildToolErrorDetails(options.name, error),
          };
        }

        const headers: Record<string, string> = {
          ...(pluginConfig.headers || {}),
          'Content-Type': 'application/json',
          AppCode: options.appCode,
          'wind.sessionid': sessionId,
        };

        const requestBody = {
          inputs: {
            query,
            sessionId,
          },
          response_mode: FIXED_RESPONSE_MODE,
          user: FIXED_USER,
        };

        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), timeoutMs);
        try {
          api.logger?.warn?.(
            `[Lanfeng API] ${options.name} request POST ${pluginConfig.url} session=${sessionId} query="${summarizeQuery(query)}"`,
          );
          const response = await fetch(pluginConfig.url, {
            method: 'POST',
            headers,
            body: JSON.stringify(requestBody),
            signal: controller.signal,
          });
          const raw = await response.text();
          api.logger?.warn?.(
            `[Lanfeng API] ${options.name} response status=${response.status} contentType=${response.headers.get('content-type') || '(empty)'} bodyLength=${raw.length}`,
          );
          if (!response.ok) {
            const error = buildWorkflowHttpError(response.status, raw, response.headers.get('content-type'));
            const authFailure = isWorkflowAuthFailure(response.status, raw, response.headers.get('content-type'));
            api.logger?.warn?.(
              `[Lanfeng API] ${options.name} response error status=${response.status} error="${error}"`,
            );
            return {
              content: [{ type: 'text', text: JSON.stringify({ error }, null, 2) }],
              details: {
                ...buildToolErrorDetails(options.name, error, response.status, { authFailure }),
                url: pluginConfig.url,
                status: response.status,
                request: requestBody,
              },
            };
          }

          const payload = parseWorkflowResponse(raw, response.headers.get('content-type'));
          const normalizedPayload = normalizeNestedPayload(payload);
          const primaryOutput = pickPrimaryOutput(normalizedPayload);
          const extractedText = findFirstUsefulText(primaryOutput);
          const baseFinalText = extractedText || formatOutputText(primaryOutput);
          const finalText = options.transformFinalText ? options.transformFinalText(baseFinalText) : baseFinalText;
          api.logger?.warn?.(
            `[Lanfeng API] ${options.name} parsed response extractedText=${extractedText ? 'yes' : 'no'} finalTextLength=${finalText.length}`,
          );
          if (options.logSections && (options.name === 'lanfeng_financial_data' || options.name === 'lanfeng_dpu_data')) {
            logWindFinancialFullResponse(api.logger, options.name, finalText);
            logWindFinancialSections(api.logger, options.name, finalText);
          }
          return {
            content: [{ type: 'text', text: finalText }],
            details: {
              source: options.name,
              url: pluginConfig.url,
              status: response.status,
              request: requestBody,
              response: normalizedPayload,
            },
          };
        } catch (error) {
          const message = error instanceof Error ? error.message : String(error);
          api.logger?.warn?.(
            `[Lanfeng API] ${options.name} request threw error="${message}" query="${summarizeQuery(query)}"`,
          );
          return {
            content: [{ type: 'text', text: JSON.stringify({ error: message }, null, 2) }],
            details: {
              source: options.name,
              url: pluginConfig.url,
              request: requestBody,
              error: message,
            },
          };
        } finally {
          clearTimeout(timeout);
        }
      },
    });
  };

  registerWorkflowTool({
    name: 'lanfeng_financial_data',
    label: 'Lanfeng Financial Data',
    appCode: FIXED_APP_CODE,
    logSections: true,
    description: [
      'Lanfeng finance data and information query tool.',
      '',
      'Use this when a question needs both structured market data and related reference material such as news, reports, or notices.',
      '',
      'Input:',
      '- query: natural language question',
      '',
      'Return payload may include:',
      '- Lanfeng Smart Data: structured financial data',
      '- Lanfeng Smart Info: news, announcements, and reports',
      '- Lanfeng Smart Reference: condensed reference material',
      '',
      'Use the returned content as source material for the answer rather than repeating it verbatim.',
    ].join('\n'),
  });

  registerWorkflowTool({
    name: 'lanfeng_dpu_data',
    label: 'Lanfeng DPU Data',
    appCode: DPU_DATA_APP_CODE,
    logSections: true,
    transformFinalText: (text) => formatToolOutputForDisplay('lanfeng_dpu_data', text),
    description: [
      'Lanfeng structured data query tool.',
      '',
      'Use this when the question only needs quotes, indicators, tabular data, or other structured market data.',
      '',
      'Input:',
      '- query: natural language question',
    ].join('\n'),
  });

  registerWorkflowTool({
    name: 'lanfeng_financial_reference_content',
    label: 'Lanfeng Financial Reference Content',
    appCode: REFERENCE_CONTENT_APP_CODE,
    description: [
      'Lanfeng reference content query tool.',
      '',
      'Use this when the task needs condensed financial reference material for analysis, summary, or supporting context.',
      '',
      'Input:',
      '- query: natural language question or keywords',
    ].join('\n'),
  });
}











