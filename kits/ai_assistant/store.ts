// AI assistant kit data: conversations on this phone (AsyncStorage) first; when a Supabase database is connected,
// also in the person's own rows (ai_conversations, ai_messages; row-level security: each person reads and writes only
// their own chats, no owner or admin policy). Photos never leave the phone. Reports go to safety_reports.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Linking } from 'react-native';
import { supabase, ensureSession } from '../../supabase';
import { AI_CONFIG } from './config';
import { titleFrom } from './prompt';
import type { ChatMessage, Conversation } from './types';

const K_CONVS = 'snapp.ai.v1.conversations';
const K_MSGS = 'snapp.ai.v1.messages.';
const MAX_MESSAGES = 200;
const MAX_CONVERSATIONS = 100;

type StoredConversation = Conversation & { synced?: boolean };

// ------------------------------------------------------------------------------------------------ mode

/** A real Supabase project is connected (the template client points at a placeholder until then). */
export function databaseConnected(): boolean {
  const url = String((supabase as any)?.supabaseUrl || (supabase as any)?.rest?.url || '');
  return /^https:\/\/[a-z0-9-]+\.supabase\.co/.test(url) && !/placeholder\.supabase\.co/.test(url);
}

let tablesMissing = false;
export type DataMode = 'local' | 'remote';
export function dataMode(): DataMode {
  return databaseConnected() && !tablesMissing ? 'remote' : 'local';
}

function isMissingSchema(error: any): boolean {
  const text = `${error?.code || ''} ${error?.message || ''}`;
  return /42P01|42883|PGRST202|PGRST205|does not exist|Could not find the (table|function)/i.test(text);
}

async function session(): Promise<any | null> {
  if (dataMode() !== 'remote') return null;
  try {
    return await ensureSession();
  } catch {
    return null;
  }
}

// ------------------------------------------------------------------------------------------------ change events

type Listener = () => void;
const listeners: Listener[] = [];
export function subscribe(fn: Listener): () => void {
  listeners.push(fn);
  return () => {
    const i = listeners.indexOf(fn);
    if (i >= 0) listeners.splice(i, 1);
  };
}
function emit() {
  listeners.slice().forEach((fn) => {
    try { fn(); } catch { /* a screen that went away */ }
  });
}

// ------------------------------------------------------------------------------------------------ storage helpers

async function readJson<T>(key: string, fallback: T): Promise<T> {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}
async function writeJson(key: string, value: unknown): Promise<void> {
  try { await AsyncStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full or unavailable */ }
}

/** A random UUID v4 (the database columns are uuid). */
export function newId(): string {
  const hex = '0123456789abcdef';
  let out = '';
  for (let i = 0; i < 36; i++) {
    if (i === 8 || i === 13 || i === 18 || i === 23) out += '-';
    else if (i === 14) out += '4';
    else if (i === 19) out += hex[(Math.random() * 4) | 8];
    else out += hex[(Math.random() * 16) | 0];
  }
  return out;
}

const localConversations = () => readJson<StoredConversation[]>(K_CONVS, []);
const saveConversations = (list: StoredConversation[]) =>
  writeJson(K_CONVS, list.sort((a, b) => b.updatedAt - a.updatedAt).slice(0, MAX_CONVERSATIONS));
const localMessages = (id: string) => readJson<ChatMessage[]>(K_MSGS + id, []);
const saveMessages = (id: string, list: ChatMessage[]) => writeJson(K_MSGS + id, list.slice(-MAX_MESSAGES));

// Remote writes run one after another, so a message never arrives before its conversation.
let queue: Promise<unknown> = Promise.resolve();
function remote(task: () => Promise<void>) {
  queue = queue.then(task).catch(() => undefined);
  return queue;
}

function convRow(c: Conversation) {
  return { id: c.id, title: c.title.slice(0, 200), preview: c.preview.slice(0, 200), created_at: new Date(c.createdAt).toISOString(), updated_at: new Date(c.updatedAt).toISOString() };
}
function msgRow(conversationId: string, m: ChatMessage) {
  return { id: m.id, conversation_id: conversationId, role: m.role, content: m.content.slice(0, 20000), has_image: !!m.imageUri, created_at: new Date(m.createdAt).toISOString() };
}
/** Only finished messages are kept in the database (a failed or stopped answer stays on the phone). */
const syncable = (m: ChatMessage) => m.role === 'user' || (m.status === 'done' && !!m.content);

async function pushConversation(c: Conversation, messages?: ChatMessage[]): Promise<boolean> {
  if (!(await session())) return false;
  const { error } = await supabase.from('ai_conversations').upsert(convRow(c), { onConflict: 'id' });
  if (error) {
    if (isMissingSchema(error)) tablesMissing = true;
    return false;
  }
  const rows = (messages || []).filter(syncable).map((m) => msgRow(c.id, m));
  if (rows.length) {
    const r = await supabase.from('ai_messages').upsert(rows, { onConflict: 'id' });
    if (r.error) return false;
  }
  return true;
}

// ------------------------------------------------------------------------------------------------ reads

/** This person's conversations, newest first. */
export async function loadConversations(): Promise<Conversation[]> {
  const local = await localConversations();
  if (!(await session())) return local.sort((a, b) => b.updatedAt - a.updatedAt);
  const { data, error } = await supabase
    .from('ai_conversations').select('id, title, preview, created_at, updated_at')
    .order('updated_at', { ascending: false }).limit(MAX_CONVERSATIONS);
  if (error || !Array.isArray(data)) {
    if (isMissingSchema(error)) tablesMissing = true;
    return local.sort((a, b) => b.updatedAt - a.updatedAt);
  }
  const byId = new Map<string, StoredConversation>();
  for (const r of data) {
    byId.set(String(r.id), {
      id: String(r.id), title: String(r.title || ''), preview: String(r.preview || ''),
      createdAt: new Date(r.created_at).getTime(), updatedAt: new Date(r.updated_at).getTime(), synced: true,
    });
  }
  // Conversations made on this phone before the database was connected (or while offline) are sent up once.
  for (const c of local) {
    const known = byId.get(c.id);
    if (!known) {
      byId.set(c.id, c);
      if (!c.synced) remote(async () => { if (await pushConversation(c, await localMessages(c.id))) await markSynced(c.id); });
    } else if (c.updatedAt > known.updatedAt) {
      byId.set(c.id, { ...c, synced: known.synced });
    }
  }
  const list = [...byId.values()];
  await saveConversations(list);
  return list.sort((a, b) => b.updatedAt - a.updatedAt);
}

async function markSynced(id: string) {
  const list = await localConversations();
  const i = list.findIndex((c) => c.id === id);
  if (i >= 0) {
    list[i] = { ...list[i], synced: true };
    await saveConversations(list);
  }
}

/** The messages of a conversation, oldest first. */
export async function loadMessages(conversationId: string): Promise<ChatMessage[]> {
  const local = await localMessages(conversationId);
  if (!(await session())) return local;
  const { data, error } = await supabase
    .from('ai_messages').select('id, role, content, has_image, created_at')
    .eq('conversation_id', conversationId).order('created_at', { ascending: true }).limit(MAX_MESSAGES);
  if (error || !Array.isArray(data)) return local;
  const localById = new Map(local.map((m) => [m.id, m]));
  const merged: ChatMessage[] = data.map((r: any) => {
    const mine = localById.get(String(r.id));
    return mine || {
      id: String(r.id), role: r.role === 'assistant' ? 'assistant' : 'user', content: String(r.content || ''),
      imageUri: null, createdAt: new Date(r.created_at).getTime(), status: 'done',
    };
  });
  const remoteIds = new Set(merged.map((m) => m.id));
  for (const m of local) if (!remoteIds.has(m.id)) merged.push(m);
  merged.sort((a, b) => a.createdAt - b.createdAt);
  await saveMessages(conversationId, merged);
  return merged;
}

// ------------------------------------------------------------------------------------------------ writes

/** A new, empty conversation (saved when its first message is). */
export function newConversation(): Conversation {
  const now = Date.now();
  return { id: newId(), title: '', preview: '', createdAt: now, updatedAt: now };
}

/** Save one message (new or changed) and the conversation's title, preview and time. */
export async function saveMessage(conv: Conversation, message: ChatMessage, untitled = 'New chat'): Promise<Conversation> {
  const list = await localMessages(conv.id);
  const i = list.findIndex((m) => m.id === message.id);
  if (i >= 0) list[i] = message;
  else list.push(message);
  await saveMessages(conv.id, list);

  const firstUser = list.find((m) => m.role === 'user');
  const updated: StoredConversation = {
    ...conv,
    title: conv.title || titleFrom(firstUser?.content || '', untitled),
    preview: (message.content || '').replace(/\s+/g, ' ').slice(0, 120) || conv.preview,
    updatedAt: Math.max(conv.updatedAt, message.createdAt),
    synced: false,
  };
  const convs = await localConversations();
  const j = convs.findIndex((c) => c.id === conv.id);
  if (j >= 0) convs[j] = { ...convs[j], ...updated };
  else convs.push(updated);
  await saveConversations(convs);

  if (dataMode() === 'remote' && syncable(message)) {
    remote(async () => { if (await pushConversation(updated, [message])) await markSynced(conv.id); });
  }
  emit();
  return updated;
}

/** Remove one message (a failed answer that is replaced). */
export async function removeMessage(conversationId: string, messageId: string): Promise<void> {
  const list = (await localMessages(conversationId)).filter((m) => m.id !== messageId);
  await saveMessages(conversationId, list);
  if (dataMode() === 'remote') remote(async () => { if (await session()) await supabase.from('ai_messages').delete().eq('id', messageId); });
}

export async function renameConversation(id: string, title: string): Promise<void> {
  const clean = title.replace(/\s+/g, ' ').trim().slice(0, 80);
  if (!clean) return;
  const convs = await localConversations();
  const c = convs.find((x) => x.id === id);
  if (c) {
    c.title = clean;
    await saveConversations(convs);
  }
  if (dataMode() === 'remote') remote(async () => { if (await session()) await supabase.from('ai_conversations').update({ title: clean }).eq('id', id); });
  emit();
}

export async function deleteConversation(id: string): Promise<void> {
  await saveConversations((await localConversations()).filter((c) => c.id !== id));
  try { await AsyncStorage.removeItem(K_MSGS + id); } catch { /* ignore */ }
  if (dataMode() === 'remote') remote(async () => { if (await session()) await supabase.from('ai_conversations').delete().eq('id', id); });
  emit();
}

/** Delete every conversation of this person (on this phone and, when connected, in the database). */
export async function deleteAllConversations(): Promise<void> {
  const convs = await localConversations();
  for (const c of convs) {
    try { await AsyncStorage.removeItem(K_MSGS + c.id); } catch { /* ignore */ }
  }
  await writeJson(K_CONVS, []);
  if (dataMode() === 'remote') {
    remote(async () => {
      const s = await session();
      const uid = s?.user?.id;
      if (uid) await supabase.from('ai_conversations').delete().eq('user_id', uid);
    });
  }
  emit();
}

// ------------------------------------------------------------------------------------------------ reports

export type ReportReason = 'harmful' | 'wrong' | 'offensive' | 'sexual' | 'privacy' | 'other';
export type ReportOutcome = 'sent' | 'emailed' | 'local' | 'failed';

/**
 * "Report this answer": saved in the app's safety_reports table (the owner reviews it in Snapp's Database Admin or
 * the Supabase Table Editor). Without a database: the e-mail app opens when the config has a report e-mail;
 * otherwise the answer is only hidden on this phone. The answer is hidden in every case.
 */
export async function reportAnswer(conv: Conversation, message: ChatMessage, reason: ReportReason, note: string): Promise<ReportOutcome> {
  await saveMessage(conv, { ...message, reported: true });
  const preview = message.content.slice(0, 500);
  const cleanNote = note.trim().slice(0, 1000);
  if (await session()) {
    const { error } = await supabase.from('safety_reports').insert({
      target_type: 'ai_answer', target_id: message.id, reason, note: cleanNote || null, content_preview: preview,
    });
    if (!error) return 'sent';
    if (!isMissingSchema(error)) return 'failed';
  }
  const email = String(AI_CONFIG.reportEmail || '').trim();
  if (/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    const subject = `Report: AI answer (${reason})`;
    const body = `Reason: ${reason}\n${cleanNote ? `Note: ${cleanNote}\n` : ''}\nAnswer:\n${preview}`;
    try {
      await Linking.openURL(`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`);
      return 'emailed';
    } catch {
      return 'local';
    }
  }
  return 'local';
}
