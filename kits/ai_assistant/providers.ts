// AI assistant kit: the providers the kit can call through the Snapp proxy with the owner's own key. Pure logic (no
// React Native), unit tested: which key to use, request bodies, answers, errors and model choice.
//
// How a call travels: the app sends the request to Snapp's /api/v3/proxy with a {{KEY_NAME}} placeholder; Snapp puts
// the owner's key (stored encrypted in Snapp Vault) in its place on the server and forwards the request to the
// provider. The key never ships inside the app. The proxy answers HTTP 200 with the provider's own body even when the
// provider refused the request, so every answer is checked here (classifyProviderError) instead of trusting "no exception".
// Apps built after 2026-11-11 have a client that throws ProxyError 'UPSTREAM_ERROR' with that body on err.data instead;
// upstreamErrorBody turns it back into the body, so both clients go through the same checks.
import type { AiError, AiErrorKind, ModelMessage, ProviderId } from './types';

export type WireFormat = 'openai' | 'anthropic' | 'gemini';

export interface ProviderDef {
  id: ProviderId;
  label: string;
  /** The key name the platform and the guides use. */
  canonical: string;
  /** Other names owners give the same key (matched on the upper-cased name). */
  alias: RegExp;
  format: WireFormat;
  /** Chat endpoint (for gemini, {model} is replaced). */
  url: string;
  /** Free endpoint that lists models (also proves the key works). null = no listing. */
  modelsUrl: string | null;
  /** The host the key must be allowed for in Snapp ("allowed hosts" of the key). */
  keyHost: string;
  /** Where the owner creates a key, and where credit is added. */
  keyUrl: string;
  billingUrl: string;
  /** Typical start of a real key, for the owner's hint (not enforced). */
  keyPrefix: string;
  /** Preferred models, cheapest capable first. The first one the key can use wins. */
  models: string[];
  /** Pattern for a fallback model when none of `models` is listed. */
  modelPattern: RegExp;
  /** Models that can read images, or true when every chat model of the provider can. */
  vision: boolean | RegExp;
  /** A model to switch to for a message with a photo when the chosen one cannot see images. */
  visionModel?: string;
}

export const PROVIDERS: Record<ProviderId, ProviderDef> = {
  openai: {
    id: 'openai', label: 'OpenAI', canonical: 'OPENAI_API_KEY',
    alias: /OPEN_?AI|CHAT_?GPT|(^|_)GPT(_|$)/,
    format: 'openai', url: 'https://api.openai.com/v1/chat/completions', modelsUrl: 'https://api.openai.com/v1/models',
    keyHost: 'openai.com', keyUrl: 'https://platform.openai.com/api-keys', billingUrl: 'https://platform.openai.com/settings/organization/billing',
    keyPrefix: 'sk-',
    models: ['gpt-4.1-mini', 'gpt-4o-mini', 'gpt-5-mini', 'gpt-5-nano'],
    modelPattern: /^gpt-[\d.]+(o)?-mini$/,
    vision: true,
  },
  anthropic: {
    id: 'anthropic', label: 'Anthropic (Claude)', canonical: 'ANTHROPIC_API_KEY',
    alias: /ANTHROPIC|CLAUDE/,
    format: 'anthropic', url: 'https://api.anthropic.com/v1/messages', modelsUrl: 'https://api.anthropic.com/v1/models?limit=100',
    keyHost: 'anthropic.com', keyUrl: 'https://console.anthropic.com/settings/keys', billingUrl: 'https://console.anthropic.com/settings/billing',
    keyPrefix: 'sk-ant-',
    models: ['claude-haiku-5-5', 'claude-haiku-4-5', 'claude-haiku-4-5-20251001', 'claude-3-5-haiku-latest'],
    modelPattern: /^claude-(haiku|sonnet)/,
    vision: true,
  },
  gemini: {
    id: 'gemini', label: 'Google Gemini', canonical: 'GEMINI_API_KEY',
    alias: /GEMINI|GMINI|GOOGLE_?AI|GOOGLE_?GEN|GENAI|AI_?STUDIO/,
    format: 'gemini', url: 'https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent',
    modelsUrl: 'https://generativelanguage.googleapis.com/v1beta/models?pageSize=200',
    keyHost: 'googleapis.com', keyUrl: 'https://aistudio.google.com/app/apikey', billingUrl: 'https://aistudio.google.com/usage',
    keyPrefix: 'AIza',
    // gemini-flash-latest first: Google lists gemini-2.5-flash to new keys but answers 404 "no longer available to new users".
    models: ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-2.0-flash', 'gemini-2.5-flash-lite'],
    modelPattern: /^gemini-[\d.]+-flash(-lite)?$/,
    vision: true,
  },
  openrouter: {
    id: 'openrouter', label: 'OpenRouter', canonical: 'OPENROUTER_API_KEY',
    alias: /OPEN_?ROUTER/,
    format: 'openai', url: 'https://openrouter.ai/api/v1/chat/completions', modelsUrl: null,
    keyHost: 'openrouter.ai', keyUrl: 'https://openrouter.ai/settings/keys', billingUrl: 'https://openrouter.ai/settings/credits',
    keyPrefix: 'sk-or-',
    models: ['openai/gpt-4o-mini', 'google/gemini-2.5-flash', 'meta-llama/llama-3.3-70b-instruct'],
    modelPattern: /mini|flash/,
    vision: /gpt-4o|gpt-4\.1|gemini|claude/,
    visionModel: 'openai/gpt-4o-mini',
  },
  groq: {
    id: 'groq', label: 'Groq', canonical: 'GROQ_API_KEY',
    alias: /GROQ/,
    format: 'openai', url: 'https://api.groq.com/openai/v1/chat/completions', modelsUrl: 'https://api.groq.com/openai/v1/models',
    keyHost: 'groq.com', keyUrl: 'https://console.groq.com/keys', billingUrl: 'https://console.groq.com/settings/billing',
    keyPrefix: 'gsk_',
    models: ['llama-3.3-70b-versatile', 'openai/gpt-oss-20b', 'llama-3.1-8b-instant'],
    modelPattern: /llama|gpt-oss/,
    vision: /llama-4|vision/,
    visionModel: 'meta-llama/llama-4-scout-17b-16e-instruct',
  },
  deepseek: {
    id: 'deepseek', label: 'DeepSeek', canonical: 'DEEPSEEK_API_KEY',
    alias: /DEEP_?SEEK/,
    format: 'openai', url: 'https://api.deepseek.com/chat/completions', modelsUrl: 'https://api.deepseek.com/models',
    keyHost: 'deepseek.com', keyUrl: 'https://platform.deepseek.com/api_keys', billingUrl: 'https://platform.deepseek.com/top_up',
    keyPrefix: 'sk-',
    models: ['deepseek-flash', 'deepseek-chat'],
    modelPattern: /flash|chat/,
    vision: /flash/,
  },
  mistral: {
    id: 'mistral', label: 'Mistral', canonical: 'MISTRAL_API_KEY',
    alias: /MISTRAL/,
    format: 'openai', url: 'https://api.mistral.ai/v1/chat/completions', modelsUrl: 'https://api.mistral.ai/v1/models',
    keyHost: 'mistral.ai', keyUrl: 'https://console.mistral.ai/api-keys', billingUrl: 'https://console.mistral.ai/billing',
    keyPrefix: '',
    models: ['mistral-small-latest', 'mistral-medium-latest'],
    modelPattern: /small|medium/,
    vision: /small|medium|pixtral/,
  },
  xai: {
    id: 'xai', label: 'xAI (Grok)', canonical: 'XAI_API_KEY',
    alias: /(^|_)X_?AI(_|$)|GROK(?!Q)/,
    format: 'openai', url: 'https://api.x.ai/v1/chat/completions', modelsUrl: 'https://api.x.ai/v1/models',
    keyHost: 'x.ai', keyUrl: 'https://console.x.ai', billingUrl: 'https://console.x.ai',
    keyPrefix: 'xai-',
    models: ['grok-4-fast-non-reasoning', 'grok-3-mini'],
    modelPattern: /grok/,
    vision: false,
  },
};

/** Order used when several AI keys exist and nothing is configured. */
export const PROVIDER_ORDER: ProviderId[] = ['openai', 'anthropic', 'gemini', 'openrouter', 'groq', 'deepseek', 'mistral', 'xai'];

const KEY_NAME_RE = /^[A-Za-z_][A-Za-z0-9_]{0,63}$/;
/** Names that look like AI keys but belong to something else. */
const NOT_AI = /MAPS|FIREBASE|YOUTUBE|PLACES|SUPABASE|STRIPE|REVENUECAT|SNAPP_/;

export function providerOfName(name: string): ProviderId | null {
  const up = String(name || '').toUpperCase();
  if (!KEY_NAME_RE.test(up) || NOT_AI.test(up)) return null;
  // OpenRouter before OpenAI ("OPENROUTER" is not an OpenAI key); Groq before xAI (GROQ vs GROK).
  for (const id of ['openrouter', 'groq', 'anthropic', 'gemini', 'deepseek', 'mistral', 'xai', 'openai'] as ProviderId[]) {
    if (up === PROVIDERS[id].canonical || PROVIDERS[id].alias.test(up)) return id;
  }
  return null;
}

export type KeyIssue = 'server_only' | 'empty';

export interface KeyChoice {
  provider: ProviderId;
  keyName: string;
  /** The value was found in the app bundle (a public key), which means the secret is readable by anyone. */
  exposed: boolean;
}

export interface KeyScan {
  choice: KeyChoice | null;
  /** Every AI-looking key found, with its provider. */
  found: Array<{ name: string; provider: ProviderId; issue?: KeyIssue }>;
}

/**
 * Pick the key to use from the app's key module (names to client values). A secret key's client value is its
 * "{{NAME}}" placeholder, a server-only one carries a marker and can never be used, a public value is the real key.
 */
export function chooseKey(
  keys: Record<string, unknown>,
  prefs: { provider?: 'auto' | ProviderId; keyName?: string | null } = {},
): KeyScan {
  const found: KeyScan['found'] = [];
  for (const [name, raw] of Object.entries(keys || {})) {
    if (name === 'default' || name === '__esModule' || !KEY_NAME_RE.test(name)) continue;
    const forced = prefs.keyName && name === prefs.keyName ? (prefs.provider && prefs.provider !== 'auto' ? prefs.provider : providerOfName(name)) : null;
    const provider = forced || providerOfName(name);
    if (!provider) continue;
    const value = typeof raw === 'string' ? raw : '';
    const issue: KeyIssue | undefined = value.startsWith('__SNAPP_SERVER_ONLY__') ? 'server_only' : !value.trim() ? 'empty' : undefined;
    found.push({ name, provider, ...(issue ? { issue } : {}) });
  }
  const usable = found.filter((f) => !f.issue);
  const exposedOf = (name: string) => {
    const v = String((keys as any)[name] ?? '');
    return !!v && v !== `{{${name}}}`;
  };
  const pick = (f: { name: string; provider: ProviderId } | undefined): KeyScan => ({
    choice: f ? { provider: f.provider, keyName: f.name, exposed: exposedOf(f.name) } : null,
    found,
  });

  if (prefs.keyName) {
    const exact = usable.find((f) => f.name === prefs.keyName);
    if (exact) return pick(exact);
  }
  const wanted = prefs.provider && prefs.provider !== 'auto' ? [prefs.provider] : PROVIDER_ORDER;
  for (const id of wanted) {
    const canonical = usable.find((f) => f.provider === id && f.name === PROVIDERS[id].canonical);
    if (canonical) return pick(canonical);
    const other = usable.filter((f) => f.provider === id).sort((a, b) => a.name.length - b.name.length)[0];
    if (other) return pick(other);
  }
  return pick(undefined);
}

// ------------------------------------------------------------------------------------------------ requests

export interface ProxyRequest {
  url: string;
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: any;
}

const placeholder = (keyName: string) => `{{${keyName}}}`;

function authHeaders(p: ProviderDef, keyName: string): Record<string, string> {
  if (p.format === 'anthropic') return { 'x-api-key': placeholder(keyName), 'anthropic-version': '2023-06-01' };
  if (p.format === 'gemini') return { 'x-goog-api-key': placeholder(keyName) };
  return { Authorization: `Bearer ${placeholder(keyName)}` };
}

/** OpenAI reasoning models (gpt-5 family, o-series) take no temperature and spend part of the budget thinking. */
const isReasoningModel = (model: string) => /^(gpt-5|o\d)/.test(model);

export function supportsImages(provider: ProviderId, model: string): boolean {
  const v = PROVIDERS[provider].vision;
  return v === true || (v instanceof RegExp && v.test(model));
}

/** The model to use for one message: the vision model when a photo is attached and the chosen one cannot see. */
export function modelForMessage(provider: ProviderId, model: string, hasImage: boolean): string {
  if (!hasImage || supportsImages(provider, model)) return model;
  return PROVIDERS[provider].visionModel || model;
}

/** Merge consecutive messages with the same role and drop leading assistant turns (Anthropic and Gemini need it). */
export function normalizeTurns(messages: ModelMessage[]): ModelMessage[] {
  const out: ModelMessage[] = [];
  for (const m of messages) {
    if (!m || (!m.content && !m.imageBase64)) continue;
    if (!out.length && m.role === 'assistant') continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) {
      out[out.length - 1] = { role: m.role, content: `${last.content}\n\n${m.content}`.trim(), imageBase64: m.imageBase64 || last.imageBase64 };
    } else {
      out.push({ ...m });
    }
  }
  return out;
}

export interface ChatRequestInput {
  provider: ProviderId;
  keyName: string;
  model: string;
  system: string;
  messages: ModelMessage[];
  maxTokens: number;
  temperature: number;
}

/** The proxy request for one chat turn. */
export function buildChatRequest(input: ChatRequestInput): ProxyRequest {
  const p = PROVIDERS[input.provider];
  const turns = normalizeTurns(input.messages);
  const headers = { 'Content-Type': 'application/json', ...authHeaders(p, input.keyName) };
  const maxTokens = Math.max(64, Math.min(4000, Math.round(input.maxTokens || 900)));
  const temperature = Math.max(0, Math.min(1, Number.isFinite(input.temperature) ? input.temperature : 0.7));

  if (p.format === 'anthropic') {
    return {
      url: p.url, method: 'POST', headers,
      body: {
        model: input.model,
        max_tokens: maxTokens,
        temperature,
        system: input.system,
        messages: turns.map((m) => ({
          role: m.role,
          content: m.imageBase64
            ? [{ type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data: m.imageBase64 } }, { type: 'text', text: m.content || '?' }]
            : m.content,
        })),
      },
    };
  }

  if (p.format === 'gemini') {
    const thinkingOff = /^gemini-2\.5-flash/.test(input.model);
    return {
      url: p.url.replace('{model}', encodeURIComponent(input.model)), method: 'POST', headers,
      body: {
        systemInstruction: { parts: [{ text: input.system }] },
        contents: turns.map((m) => ({
          role: m.role === 'assistant' ? 'model' : 'user',
          parts: [
            ...(m.imageBase64 ? [{ inline_data: { mime_type: 'image/jpeg', data: m.imageBase64 } }] : []),
            { text: m.content || '?' },
          ],
        })),
        generationConfig: {
          // Gemini counts its thinking inside the output budget: thinking is turned off where the model allows it,
          // and the budget is larger elsewhere, so a short answer is never cut to nothing.
          maxOutputTokens: thinkingOff ? maxTokens : Math.max(maxTokens, 2048),
          temperature,
          ...(thinkingOff ? { thinkingConfig: { thinkingBudget: 0 } } : {}),
        },
      },
    };
  }

  // OpenAI wire format (OpenAI, OpenRouter, Groq, DeepSeek, Mistral, xAI).
  const reasoning = input.provider === 'openai' && isReasoningModel(input.model);
  const messages = [
    { role: 'system', content: input.system },
    ...turns.map((m) => ({
      role: m.role,
      content: m.imageBase64
        ? [{ type: 'text', text: m.content || '?' }, { type: 'image_url', image_url: { url: `data:image/jpeg;base64,${m.imageBase64}` } }]
        : m.content,
    })),
  ];
  const body: Record<string, any> = { model: input.model, messages };
  if (input.provider === 'openai') body.max_completion_tokens = reasoning ? Math.max(maxTokens * 4, 4000) : maxTokens;
  else body.max_tokens = maxTokens;
  if (!reasoning) body.temperature = temperature;
  return { url: p.url, method: 'POST', headers, body };
}

/** The proxy request that lists the key's models (free; also proves the key is accepted). */
export function buildModelsRequest(provider: ProviderId, keyName: string): ProxyRequest | null {
  const p = PROVIDERS[provider];
  if (provider === 'openrouter') {
    return { url: 'https://openrouter.ai/api/v1/key', method: 'GET', headers: authHeaders(p, keyName) };
  }
  if (!p.modelsUrl) return null;
  return { url: p.modelsUrl, method: 'GET', headers: authHeaders(p, keyName) };
}

/** Model ids from a models-list answer. */
export function parseModelList(provider: ProviderId, data: any): string[] {
  if (!data || typeof data !== 'object') return [];
  if (PROVIDERS[provider].format === 'gemini') {
    const list: any[] = Array.isArray(data.models) ? data.models : [];
    return list
      .filter((m) => !Array.isArray(m?.supportedGenerationMethods) || m.supportedGenerationMethods.includes('generateContent'))
      .map((m) => String(m?.name || '').replace(/^models\//, ''))
      .filter(Boolean);
  }
  const list: any[] = Array.isArray(data.data) ? data.data : [];
  return list.map((m) => String(m?.id || '')).filter(Boolean);
}

/** The model to use: the first preferred one the key lists, else one matching the pattern, else the first preferred. */
export function pickModel(provider: ProviderId, available: string[], exclude: string[] = []): string {
  const p = PROVIDERS[provider];
  const ok = (m: string) => !exclude.includes(m);
  if (available.length) {
    const preferred = p.models.find((m) => ok(m) && available.includes(m));
    if (preferred) return preferred;
    const matching = available.filter((m) => ok(m) && p.modelPattern.test(m)).sort();
    if (matching.length) return matching[matching.length - 1];
  }
  return p.models.find(ok) || p.models[0];
}

// ------------------------------------------------------------------------------------------------ answers

/** Mask anything that looks like a key in a provider message before it is shown to the owner. */
export function redactSecrets(text: string): string {
  return String(text || '')
    .replace(/\b(sk-(?:ant-|or-|proj-)?|gsk_|xai-|AIza)[A-Za-z0-9_\-*.]{6,}/g, '[key]')
    .replace(/\bBearer\s+\S+/gi, 'Bearer [key]')
    .slice(0, 220);
}

const errorText = (data: any): string => {
  if (!data) return '';
  if (typeof data === 'string') return data;
  const e = data.error;
  if (typeof e === 'string') return e;
  return String(e?.message || data.message || e?.status || e?.type || '').trim();
};

/** The provider's numeric status inside an error body, when it gives one (Gemini, OpenRouter). */
function bodyStatus(data: any): number {
  const n = Number(data?.error?.code ?? data?.status_code ?? data?.code);
  return Number.isFinite(n) && n >= 100 && n < 600 ? n : 0;
}

/** Classify a provider error body (the proxy forwards it with HTTP 200). null = not an error. */
export function classifyProviderError(provider: ProviderId, data: any): AiError | null {
  if (data === null || data === undefined) return { kind: 'empty', provider };
  if (typeof data === 'string') {
    // A non-JSON answer: an HTML error page or plain text.
    if (/<html|<!doctype/i.test(data)) return { kind: 'provider', provider, detail: 'The provider answered with an error page.' };
    return null;
  }
  if (typeof data !== 'object') return { kind: 'empty', provider };
  const hasError = data.error !== undefined && data.error !== null || data.type === 'error';
  if (!hasError) return null;

  const msg = errorText(data);
  const e = typeof data.error === 'object' ? data.error : {};
  const code = String(e.code ?? '').toLowerCase();
  const type = String(e.type ?? '').toLowerCase();
  const status = String(e.status ?? '').toUpperCase();
  const n = bodyStatus(data);
  const text = `${code} ${type} ${status} ${msg}`.toLowerCase();
  const detail = redactSecrets(msg || code || type || status);
  const err = (kind: AiErrorKind): AiError => ({ kind, provider, detail });

  if (/insufficient_quota|billing|credit balance|insufficient balance|exceeded your current quota|payment required|quota exceeded|out of credits|requires more credits/.test(text) || n === 402) return err('quota');
  if (/invalid_api_key|incorrect api key|api key not valid|api_key_invalid|authentication|unauthenticated|invalid x-api-key|no api key|didn't provide an api key|did not provide an api key|missing.*(api key|authorization)|invalid authorization|invalid_authentication|user not found|no auth credentials/.test(text) || n === 401) return err('invalid_key');
  if (/permission_denied|permission_error|has not been used in project|api has not been enabled|service_disabled|not allowed to use|country, region, or territory|unsupported_country/.test(text) || n === 403) {
    return /model/.test(text) ? err('model') : err('invalid_key');
  }
  if (/model_not_found|not_found_error|does not exist|is not found for api version|no such model|unknown model|invalid model|model .* (not|is) (found|available|supported|deprecated|decommissioned)|decommissioned|deprecated/.test(text) || (n === 404)) return err('model');
  if (/rate_limit|rate limit|too many requests|resource_exhausted|tokens per min|requests per min/.test(text) || n === 429) {
    return /quota|billing|plan|per day|daily/.test(text) && !/per min/.test(text) ? err('quota') : err('rate');
  }
  if (/content_filter|safety|blocked|content_policy|moderation|flagged/.test(text)) return err('blocked');
  if (/overloaded|server_error|api_error|internal|unavailable|timeout|bad gateway/.test(text) || n >= 500) return err('provider');
  if (/model|unsupported parameter|unsupported_parameter|unsupported value|max_tokens|max_completion_tokens/.test(text) && /model/.test(text)) return err('model');
  if (/invalid_request|invalid_argument|bad request|validation|unsupported/.test(text) || n === 400) return err('bad_request');
  return err('provider');
}

export interface ParsedAnswer {
  text: string;
  truncated: boolean;
  blocked: boolean;
}

/** The answer text of a successful provider response. */
export function parseAnswer(provider: ProviderId, data: any): ParsedAnswer {
  const fmt = PROVIDERS[provider].format;
  if (typeof data === 'string') return { text: data.trim(), truncated: false, blocked: false };
  if (fmt === 'anthropic') {
    const parts: any[] = Array.isArray(data?.content) ? data.content : [];
    const text = parts.filter((b) => b?.type === 'text').map((b) => String(b.text || '')).join('').trim();
    return { text, truncated: data?.stop_reason === 'max_tokens', blocked: data?.stop_reason === 'refusal' && !text };
  }
  if (fmt === 'gemini') {
    const cand = Array.isArray(data?.candidates) ? data.candidates[0] : null;
    const parts: any[] = Array.isArray(cand?.content?.parts) ? cand.content.parts : [];
    const text = parts.filter((p) => !p?.thought).map((p) => String(p?.text || '')).join('').trim();
    const reason = String(cand?.finishReason || '');
    const blocked = !!data?.promptFeedback?.blockReason || /SAFETY|PROHIBITED|BLOCKLIST|SPII|RECITATION/.test(reason);
    return { text, truncated: reason === 'MAX_TOKENS', blocked: blocked && !text };
  }
  const choice = Array.isArray(data?.choices) ? data.choices[0] : null;
  const content = choice?.message?.content;
  const text = (Array.isArray(content) ? content.map((c: any) => (typeof c === 'string' ? c : c?.text || '')).join('') : String(content ?? '')).trim();
  const refusal = String(choice?.message?.refusal || '').trim();
  const finish = String(choice?.finish_reason || '');
  return { text: text || refusal, truncated: finish === 'length', blocked: finish === 'content_filter' && !text };
}

/** Errors thrown by the app's api-proxy client (proxyFetch): ProxyError with code and status. */
export function classifyProxyError(e: any): AiError {
  const code = String(e?.code || '');
  const status = Number(e?.status || 0);
  const message = String(e?.message || '');
  switch (code) {
    case 'NETWORK_ERROR': return { kind: 'offline' };
    case 'TIMEOUT': return { kind: 'timeout' };
    case 'PLAN_DAILY_LIMIT_EXCEEDED': return { kind: 'plan_limit', detail: e?.limit ? String(e.limit) : undefined };
    case 'RATE_LIMIT_EXCEEDED': return { kind: 'plan_limit' };
    case 'INVALID_PROXY_TOKEN': return { kind: 'token' };
    case 'KEY_HOST_NOT_ALLOWED': {
      const m = message.match(/\(allowed: ([^)]*)\)/);
      return { kind: 'key_host', allowedHosts: m ? m[1] : undefined, detail: redactSecrets(message) };
    }
    case 'KEY_NOT_ALLOWED': return { kind: 'key_forbidden', detail: redactSecrets(message) };
    // The proxy found no key for this provider under any common name.
    case 'KEY_NOT_FOUND': return { kind: 'no_key', detail: redactSecrets(message) };
    case 'INVALID_KEY_VALUE': return { kind: 'invalid_key', detail: 'The key value in Snapp contains spaces or a whole command.' };
    case 'RESPONSE_TOO_LARGE': return { kind: 'provider', detail: 'The answer was too large.' };
    case 'CONNECTION_ERROR': return { kind: 'provider', detail: 'Snapp could not reach the AI service.' };
    default:
      if (status === 504) return { kind: 'timeout' };
      if (status === 429) return { kind: 'plan_limit' };
      if (status === 0 && /network|fetch|connect/i.test(message)) return { kind: 'offline' };
      return { kind: 'provider', detail: redactSecrets(message || code) };
  }
}

/**
 * The provider's error body from a ProxyError 'UPSTREAM_ERROR' (strict clients throw on a provider status of 400 or
 * more), shaped so classifyProviderError reads it. undefined for any other error.
 */
export function upstreamErrorBody(e: any): any {
  if (!e || e.code !== 'UPSTREAM_ERROR') return undefined;
  const status = Number(e.status) || 500;
  const data = e.data;
  if (data && typeof data === 'object' && (data.error !== undefined && data.error !== null || data.type === 'error')) {
    // Keep the provider body; add the status where the body has none (bodyStatus reads error.code).
    if (typeof data.error === 'object' && data.error && data.error.code === undefined && data.status_code === undefined && data.code === undefined) {
      return { ...data, status_code: status };
    }
    return data;
  }
  const text = typeof data === 'string' ? data.slice(0, 300) : String(e.message || '');
  return { error: { code: status, message: text }, status_code: status };
}

// ------------------------------------------------------------------------------------------------ Snapp AI

/**
 * Snapp AI: Snapp's own managed AI, reached through the same proxy with no key in the request. Snapp adds its fixed
 * safety rules in front of the app's instructions, picks the model and never names it. Used when Snapp AI is on for
 * the app (the server says so); otherwise the app's own key is used as above.
 */
export const SNAPP_AI_URL = 'snapp-ai://chat';

export type SnappMode = 'chat' | 'one_shot' | 'status';

export function buildSnappRequest(input: {
  mode: SnappMode;
  instructions: string;
  messages: ModelMessage[];
  maxTokens: number;
  endUser: string;
  authToken?: string | null;
}): ProxyRequest {
  const headers: Record<string, string> = { 'Content-Type': 'application/json', 'x-snapp-end-user': input.endUser };
  if (input.authToken) headers.Authorization = `Bearer ${input.authToken}`;
  return {
    url: SNAPP_AI_URL, method: 'POST', headers,
    body: {
      mode: input.mode,
      instructions: input.instructions,
      max_tokens: Math.max(64, Math.min(900, Math.round(input.maxTokens || 900))),
      conversation: normalizeTurns(input.messages).map((m) => ({ role: m.role, content: m.content, ...(m.imageBase64 ? { image: m.imageBase64 } : {}) })),
    },
  };
}

export type SnappOutcome =
  | { kind: 'answer'; text: string; truncated: boolean; leftToday: number | null }
  | { kind: 'ready' }
  | { kind: 'error'; error: AiError }
  /** Snapp AI is off for this app (or not available): use the app's own key. */
  | { kind: 'off' };

/** What a Snapp AI answer (the data the proxy returns) means. Anything unknown is 'off', never an error. */
export function readSnappReply(data: any): SnappOutcome {
  if (data && typeof data === 'object' && typeof data.text === 'string') {
    return { kind: 'answer', text: data.text.trim(), truncated: !!data.truncated, leftToday: Number.isFinite(data.left_today) ? Number(data.left_today) : null };
  }
  if (data && typeof data === 'object' && data.ok === true) return { kind: 'ready' };
  const e = data && typeof data === 'object' && data.error && typeof data.error === 'object' ? data.error : null;
  const err = (kind: AiErrorKind, extra: Partial<AiError> = {}): SnappOutcome => ({ kind: 'error', error: { kind, snapp: true, ...extra } });
  switch (String(e?.type || '')) {
    case 'allowance_reached': return err('resting', { resetAt: e.reset_at || undefined, detail: e.allowance ? String(e.allowance) : undefined });
    case 'limit_reached':
      if (e.scope === 'day') return err('limit', { detail: String(e.limit || '') });
      if (e.scope === 'photos') return err('photo_limit', { detail: String(e.limit || '') });
      return err('rate');
    case 'blocked': return err('blocked');
    case 'timeout': return err('timeout');
    case 'bad_request': return err('bad_request');
    case 'provider_error': return err('provider');
    default: return { kind: 'off' }; // managed_off, not_configured, or a Snapp server without Snapp AI
  }
}
