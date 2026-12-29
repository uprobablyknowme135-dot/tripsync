// AI assistant kit: what people see when there is no answer. End users get a short, friendly line; the app's creator
// gets the exact fix (which key, where, what to change). Pure logic, unit tested.
import { PROVIDERS } from './providers';
import { fill, type KitStrings } from './strings';
import type { AiError, ProviderId } from './types';

/** The line an end user sees. Never technical, never blames them, never mentions keys. */
export function userErrorText(e: AiError, s: KitStrings): string {
  switch (e.kind) {
    case 'no_key': return s.errors.no_key;
    case 'quota': return s.errors.quota;
    case 'plan_limit': return s.errors.plan_limit;
    case 'rate': return s.errors.rate;
    case 'blocked': return s.errors.blocked;
    case 'timeout': return s.errors.timeout;
    case 'offline': return s.errors.offline;
    case 'provider': return s.errors.provider;
    case 'empty': return s.errors.empty;
    case 'limit': return fill(s.errors.limit, { n: e.detail || '' });
    case 'photo_limit': return fill(s.errors.photo_limit, { n: e.detail || '' });
    case 'resting': return e.resetAt ? fill(s.errors.resting, { date: restDate(e.resetAt) }) : s.errors.restingSoon;
    default: return s.errors.unavailable; // invalid_key, key_host, key_forbidden, model, bad_request, token
  }
}

/** A Snapp AI reset date in the phone's language ("November 14"). */
function restDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  try { return d.toLocaleDateString(undefined, { month: 'long', day: 'numeric' }); } catch { return d.toISOString().slice(0, 10); }
}

const label = (p?: ProviderId) => (p && PROVIDERS[p] ? PROVIDERS[p].label : 'AI');

/** What the creator must do. null when the end-user line says it all (offline, rate, daily cap). */
export function ownerFixText(e: AiError, s: KitStrings): string | null {
  if (e.kind === 'resting') {
    const date = e.resetAt ? restDate(e.resetAt) : '';
    return e.detail === 'trial' ? s.owner.restingTrial : e.detail === 'preview' ? fill(s.owner.restingPreview, { date }) : fill(s.owner.resting, { date });
  }
  // Snapp AI needs no key: only its plan and build messages concern the creator.
  if (e.snapp && e.kind !== 'plan_limit' && e.kind !== 'token') return null;
  const provider = label(e.provider);
  const keyName = e.keyName || (e.provider ? PROVIDERS[e.provider].canonical : 'OPENAI_API_KEY');
  const host = e.provider ? PROVIDERS[e.provider].keyHost : '';
  const vars = { provider, keyName, model: e.model || '', host, hosts: e.allowedHosts || '-', environment: s.snapp.environment };
  let text: string | null;
  switch (e.kind) {
    case 'invalid_key': text = fill(s.owner.invalid_key, vars); break;
    case 'key_host': text = fill(s.owner.key_host, vars); break;
    case 'key_forbidden': text = fill(s.owner.key_forbidden, vars); break;
    case 'quota': text = fill(s.owner.quota, vars); break;
    case 'rate': text = fill(s.owner.rate, vars); break;
    case 'model': text = fill(s.owner.model, vars); break;
    case 'plan_limit': text = s.owner.plan_limit; break;
    case 'token': text = s.owner.token; break;
    case 'bad_request': text = fill(s.owner.bad_request, vars); break;
    case 'provider': text = fill(s.owner.provider, vars); break;
    case 'empty': text = fill(s.owner.empty, vars); break;
    case 'blocked': text = fill(s.owner.blocked, vars); break;
    case 'timeout': text = fill(s.owner.timeout, vars); break;
    default: text = null; // no_key has the setup card; offline and limit need nothing from the creator
  }
  if (text && e.detail && !['plan_limit', 'token', 'limit'].includes(e.kind)) text += `\n${fill(s.owner.detail, { detail: e.detail })}`;
  return text;
}

/** The link that fixes it, when there is one (create a key, add credit). */
export function ownerFixLink(e: AiError): { url: string; kind: 'key' | 'billing' } | null {
  if (!e.provider) return null;
  const p = PROVIDERS[e.provider];
  if (e.kind === 'quota') return { url: p.billingUrl, kind: 'billing' };
  if (e.kind === 'invalid_key') return { url: p.keyUrl, kind: 'key' };
  return null;
}

/** The numbered setup steps for one provider. */
export function setupSteps(provider: ProviderId, s: KitStrings, keyName?: string): string[] {
  const p = PROVIDERS[provider];
  return [
    fill(s.owner.step1, { provider: p.label }),
    fill(s.owner.step2, { settings: s.snapp.settings, environment: s.snapp.environment, addKey: s.snapp.addKey }),
    fill(s.owner.step3, { keyName: keyName || p.canonical }),
    s.owner.step4,
  ];
}

/** Providers offered on the setup card, best first: the one the app asks for, else OpenAI, Gemini, Anthropic. */
export function setupProviders(preferred?: ProviderId | 'auto'): ProviderId[] {
  const base: ProviderId[] = ['openai', 'gemini', 'anthropic', 'openrouter', 'groq', 'deepseek'];
  if (!preferred || preferred === 'auto') return base;
  return [preferred, ...base.filter((p) => p !== preferred)];
}
