// AI assistant kit: the UI language and small formatting helpers.
import i18n from '../../locales';
import { AI_CONFIG } from './config';
import { STRINGS, fill, type KitStrings } from './strings';
import type { KitLanguage } from './types';

const LANGS: KitLanguage[] = ['en', 'tr', 'es', 'fr', 'ru', 'de', 'it', 'pt'];

export function kitLanguage(): KitLanguage {
  const fixed = AI_CONFIG.language;
  if (fixed && fixed !== 'auto' && LANGS.includes(fixed)) return fixed;
  let phone = 'en';
  try {
    phone = String((i18n as any)?.locale || 'en');
  } catch {
    /* no i18n in this app */
  }
  const code = phone.toLowerCase().split(/[-_]/)[0] as KitLanguage;
  return LANGS.includes(code) ? code : 'en';
}

export function useKitStrings(): { s: KitStrings; lang: KitLanguage } {
  const lang = kitLanguage();
  return { s: STRINGS[lang], lang };
}

export function kitStrings(): KitStrings {
  return STRINGS[kitLanguage()];
}

export { fill };

export const LOCALE_TAG: Record<KitLanguage, string> = { en: 'en-US', tr: 'tr-TR', es: 'es-ES', fr: 'fr-FR', ru: 'ru-RU', de: 'de-DE', it: 'it-IT', pt: 'pt-BR' };

/** "Today", "Yesterday" or a short date, for the history list. */
export function dayLabel(ms: number, now = Date.now(), lang: KitLanguage = kitLanguage()): string {
  const s = STRINGS[lang];
  const d = new Date(ms);
  const n = new Date(now);
  const sameDay = (a: Date, b: Date) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  if (sameDay(d, n)) return s.history.today;
  const y = new Date(now - 86400000);
  if (sameDay(d, y)) return s.history.yesterday;
  try {
    return d.toLocaleDateString(LOCALE_TAG[lang], { day: 'numeric', month: 'short', ...(d.getFullYear() !== n.getFullYear() ? { year: 'numeric' } : {}) });
  } catch {
    return `${d.getDate()}.${d.getMonth() + 1}.${d.getFullYear()}`;
  }
}

/** Uppercase in the APP language (not the phone's: a Turkish phone would print a dotted I in a German app). */
export function upperIn(text: string, lang: string = kitLanguage()): string {
  const t = String(text || '');
  try {
    return t.toLocaleUpperCase(lang);
  } catch {
    return t.toUpperCase();
  }
}

/** Two letters for the avatar: the configured initials, else the first letters of the name. */
export function initialsOf(name: string, fixed?: string): string {
  const f = String(fixed || '').trim();
  if (f) return upperIn(f.slice(0, 2));
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  if (!words.length) return '';
  return upperIn(words.length > 1 ? words[0][0] + words[1][0] : words[0].slice(0, 1));
}

/** The avatar's text: the fixed initials, nothing when an icon is set (the icon shows), else the name's initials. */
export function avatarText(name: string, avatar?: { initials?: string; icon?: string } | null): string {
  if (avatar?.initials && String(avatar.initials).trim()) return initialsOf(name, avatar.initials);
  return avatar?.icon ? '' : initialsOf(name);
}
