// AI assistant kit: the starter content from config.ts made safe to draw (trimmed, limited, photo actions only when
// photos are on) and when the examples show. Pure logic, unit tested.
import type { AssistantConfig, ExampleCard, QuickAction, Role } from './types';

export interface Starter {
  welcome: string;
  placeholder: string;
  photoLabel: string;
  quickActions: QuickAction[];
  exampleChat: Array<{ role: Role; text: string }>;
  exampleCards: ExampleCard[];
}

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');

/** The config's starter content, cleaned. Missing parts fall back to the greeting, tagline and suggestions. */
export function cleanStarter(cfg: Pick<AssistantConfig, 'starter' | 'greeting' | 'tagline' | 'suggestions' | 'features'>): Starter {
  const raw: any = cfg.starter || {};
  const photos = !!cfg.features?.imageInput;

  let quickActions: QuickAction[] = (Array.isArray(raw.quickActions) ? raw.quickActions : [])
    .map((a: any) => ({ label: str(a?.label), ask: str(a?.ask), icon: str(a?.icon) || undefined, photo: !!a?.photo }))
    .filter((a: QuickAction) => a.label && (a.ask || a.photo) && (photos || !a.photo));
  if (!quickActions.length) {
    quickActions = (cfg.suggestions || []).map(str).filter(Boolean).map((q) => ({ label: q, ask: q, photo: false }));
  }

  // User first, roles alternating, ending on an answer.
  const chat: Array<{ role: Role; text: string }> = [];
  for (const t of Array.isArray(raw.exampleChat) ? raw.exampleChat : []) {
    const role: Role | null = t?.role === 'user' || t?.role === 'assistant' ? t.role : null;
    const text = str(t?.text);
    if (!role || !text) continue;
    const want: Role = chat.length % 2 === 0 ? 'user' : 'assistant';
    if (role !== want) continue;
    chat.push({ role, text });
    if (chat.length === 6) break;
  }
  if (chat.length % 2 === 1) chat.pop();

  const exampleCards: ExampleCard[] = (Array.isArray(raw.exampleCards) ? raw.exampleCards : [])
    .map((c: any) => ({
      title: str(c?.title), body: str(c?.body), tag: str(c?.tag) || undefined, icon: str(c?.icon) || undefined, ask: str(c?.ask) || undefined,
      tags: Array.isArray(c?.tags) ? c.tags.map(str).filter(Boolean).slice(0, 3) : undefined,
    }))
    .filter((c: ExampleCard) => c.title && c.body)
    .slice(0, 3);

  return {
    welcome: str(raw.welcome) || str(cfg.greeting) || str(cfg.tagline),
    placeholder: str(raw.placeholder),
    photoLabel: photos ? str(raw.photoLabel) : '',
    quickActions: quickActions.slice(0, 4),
    exampleChat: chat,
    exampleCards,
  };
}

/** Examples show until the person clears them or has a real conversation. */
export function examplesVisible(state: { hidden: boolean; realChats: number }): boolean {
  return !state.hidden && state.realChats === 0;
}

/** The usage pill: nothing without a daily cap, else how many free messages are left today. */
export function usageState(u: { limit: number; left: number | null } | null): { show: false } | { show: true; left: number; limit: number; out: boolean } {
  if (!u || !u.limit || u.left === null) return { show: false };
  return { show: true, left: u.left, limit: u.limit, out: u.left <= 0 };
}
