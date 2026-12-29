// AI assistant kit types (Snapp maintains this file; the app edits only config.ts).

export type KitLanguage = 'en' | 'tr' | 'es' | 'fr' | 'ru' | 'de' | 'it' | 'pt';

/** AI providers the kit can call through the Snapp proxy with the owner's own key. */
export type ProviderId = 'openai' | 'anthropic' | 'gemini' | 'openrouter' | 'groq' | 'deepseek' | 'mistral' | 'xai';

export interface AssistantConfig {
  /** The assistant's name, shown in the header and the welcome screen. */
  assistantName: string;
  /** One short line under the name ("Your plant care helper"). */
  tagline: string;
  /** Kit UI language ('en', 'tr', 'es', 'fr', 'ru', 'de', 'it', 'pt'), or 'auto' to follow the phone. */
  language: KitLanguage | 'auto';
  /**
   * Who the assistant is and how it behaves, in plain words (role, expertise, tone, what it helps with). Snapp always
   * puts a fixed safety preamble before it; it cannot be removed here.
   */
  instructions: string;
  /** Topics the assistant politely declines (e.g. 'medical diagnosis', 'betting tips'). */
  declineTopics: string[];
  /**
   * The language answers are written in. 'user' (default) answers in the language the person writes in; a code such
   * as 'es' always answers in that language.
   */
  answerLanguage: 'user' | KitLanguage;
  /** Short starter questions shown as chips on the welcome screen (3 to 6), in the app's language. */
  suggestions: string[];
  /** First message the assistant shows in a new chat. Empty = only the welcome screen. */
  greeting: string;
  /** Avatar: initials (1-2 letters) and an Ionicons icon used when there are no initials. */
  avatar: { initials?: string; icon?: string };

  /**
   * Starter content written for THIS app, in the app's language, so no screen opens empty. The examples are shown
   * labelled "Example" until the person has a real chat or clears them; they are never saved as the person's data.
   */
  starter: StarterContent;

  /**
   * AI provider. 'auto' (default) uses whichever AI key the owner added in Snapp (OpenAI, Anthropic, Gemini,
   * OpenRouter, Groq, DeepSeek, Mistral or xAI), under any common name (OPENAI_API_KEY, OPEN_AI_KEY, GEMINI ...).
   */
  provider: 'auto' | ProviderId;
  /** Exact key name in Snapp to use. null = found automatically. */
  keyName: string | null;
  /** Exact model id. null (recommended) = a fast, low-cost model that this key can use, chosen automatically. */
  model: string | null;
  /** Longest answer in tokens (about 0.75 words each). Keep it under about 1200 so answers finish in time. */
  maxAnswerTokens: number;
  /** 0 to 1. Lower is more focused, higher is more creative. */
  temperature: number;

  features: {
    /** Attach a photo to a question (only with providers and models that can see images). */
    imageInput: boolean;
    /** "Read aloud" on answers (on-device text to speech, free). */
    readAloud: boolean;
    /** Several conversations with a history list. false = one running chat. */
    history: boolean;
    /** Word-by-word reveal of each answer. */
    reveal: boolean;
  };

  /** Courtesy cap per person per day, counted on the phone (0 = no cap). Protects the owner's AI bill. */
  messagesPerDay: number;
  /** Contact e-mail for reports when no database is connected. Only one the user gave; never invented. */
  reportEmail: string | null;

  ui: {
    /** 'bubbles' (default): the person's messages in a soft accent bubble, answers full width. 'cards': answers in cards. */
    style?: 'bubbles' | 'cards';
    /** Font family for headings, matching .snapp/design.md. */
    headingFontFamily?: string;
    /** Corner radius of bubbles, cards and the composer; defaults to the theme's. */
    radius?: number;
    /** 'calm' (default): soft washes, thin lines. 'bold': solid color blocks, thick outlines, hard shadows, heavy headings. */
    personality?: Personality;
    /** How strongly the theme's primary color is used: 'soft' (default for calm) or 'strong' (default for bold). */
    accent?: AccentLevel;
  };
}

export type Personality = 'calm' | 'bold';
export type AccentLevel = 'soft' | 'strong';

/** A home button: a short label and the question it sends; photo: true asks for a photo first. */
export interface QuickAction {
  label: string;
  ask: string;
  /** Ionicons name. */
  icon?: string;
  photo?: boolean;
}

/** A sample result (a care plan, a packing list, an outfit) shown as an example until real results exist. */
export interface ExampleCard {
  title: string;
  /** Short Markdown. */
  body: string;
  /** A small label above the title ("Packing list", "Diagnosis"). */
  tag?: string;
  /** Up to 3 short facts under the body, the first one highlighted ("You have 9 of 12", "18 items", "Easy"). */
  tags?: string[];
  /** Ionicons name. */
  icon?: string;
  /** The question a tap on the card sends; defaults to the title. */
  ask?: string;
}

export interface StarterContent {
  /** One short welcome line for this audience ("Sad plant? Snap a leaf and I tell you what it needs."). */
  welcome: string;
  /** A realistic example input for the ask field ("e.g. 4 days in Oslo, carry-on only"). */
  placeholder: string;
  /** The photo button when features.imageInput is on ("Snap a leaf", "Scan a label"). */
  photoLabel: string;
  /** 2 to 4 home buttons for this use case. */
  quickActions: QuickAction[];
  /** A short example exchange (2 to 4 turns, user first) shown in an empty chat. */
  exampleChat: Array<{ role: Role; text: string }>;
  /** 2 or 3 sample results that look like what this app really produces. */
  exampleCards: ExampleCard[];
}

export type Role = 'user' | 'assistant';

export type MessageStatus = 'sending' | 'done' | 'error' | 'stopped';

export interface ChatMessage {
  id: string;
  role: Role;
  /** Markdown for answers, plain text for the person's messages. */
  content: string;
  /** Local file URI of an attached photo (stays on this phone). */
  imageUri?: string | null;
  createdAt: number;
  status: MessageStatus;
  /** Set on a failed answer: why it failed. */
  error?: AiErrorKind;
  /** Answer reported by the person (hidden behind a notice). */
  reported?: boolean;
  /** The answer hit the length limit. */
  truncated?: boolean;
}

export interface Conversation {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
  /** Last message preview for the history list. */
  preview: string;
}

/** Why a request did not produce an answer. */
export type AiErrorKind =
  | 'no_key' // no AI key in Snapp for this app
  | 'invalid_key' // the provider rejected the key (wrong, empty, revoked, or another provider's key)
  | 'key_host' // the key in Snapp is bound to another host
  | 'key_forbidden' // a server-only key was requested
  | 'quota' // the provider account has no credit or reached its quota
  | 'rate' // too many requests per minute at the provider
  | 'model' // no model this key can use (after automatic fallback)
  | 'bad_request' // the provider did not accept the request
  | 'blocked' // the provider's safety filter stopped the answer
  | 'plan_limit' // the app used its Snapp Vault daily request limit
  | 'token' // this build carries an old proxy token
  | 'timeout'
  | 'offline'
  | 'provider' // provider down, overloaded, or an unknown error
  | 'empty' // the provider answered with no text
  | 'limit' // the per-person daily cap (config.ts, or Snapp AI's own cap with snapp: true)
  | 'photo_limit' // Snapp AI: today's photos for this person are used
  | 'resting'; // Snapp AI: the creator's monthly allowance (or the free preview or trial) is used until resetAt

export interface AiError {
  kind: AiErrorKind;
  /** Short technical detail for the app owner (never shown to end users, never contains a key). */
  detail?: string;
  provider?: ProviderId;
  keyName?: string;
  model?: string;
  /** Hosts the key may be sent to (key_host). */
  allowedHosts?: string;
  /** The error came from Snapp AI (no key involved: nothing for the creator to fix in a key). */
  snapp?: boolean;
  /** Snapp AI 'resting': when the assistant answers again (ISO date), absent for the one-time trial. */
  resetAt?: string;
}

export type AiResult =
  | { ok: true; text: string; provider: ProviderId | 'snapp'; model: string; truncated: boolean }
  | { ok: false; error: AiError };

/** A message as sent to the model. */
export interface ModelMessage {
  role: Role;
  content: string;
  /** Base64 JPEG (no data: prefix), only on the latest user message. */
  imageBase64?: string;
}
