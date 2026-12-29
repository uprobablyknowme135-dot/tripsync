// AI assistant kit: hooks and the hand-off that the home blocks share with the chat screen.
//   askAssistant('Explain step 2', photo)  then open the chat page: <AssistantChat /> starts a new chat with it.
import { useCallback, useEffect, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { AI_CONFIG } from './config';
import { usage } from './ai';
import { loadConversations, subscribe } from './store';
import { cleanStarter, examplesVisible, usageState, type Starter } from './starter';
import type { Picked } from './photo';
import type { Conversation } from './types';

// ------------------------------------------------------------------------------------------------ ask hand-off

export type PendingAsk = { text: string; photo: Picked | null };
let pending: PendingAsk | null = null;
const askListeners: Array<() => void> = [];

/** Queue a question (and an optional photo) for the chat; the open or next opened <AssistantChat /> sends it. */
export function askAssistant(text: string, photo?: Picked | null): void {
  pending = { text: String(text || '').trim(), photo: photo || null };
  askListeners.slice().forEach((fn) => {
    try { fn(); } catch { /* a screen that went away */ }
  });
}
/** Used by the chat screen. */
export function takeAsk(): PendingAsk | null {
  const p = pending;
  pending = null;
  return p;
}
export function hasAsk(): boolean {
  return !!pending;
}
export function onAsk(fn: () => void): () => void {
  askListeners.push(fn);
  return () => {
    const i = askListeners.indexOf(fn);
    if (i >= 0) askListeners.splice(i, 1);
  };
}

// ------------------------------------------------------------------------------------------------ recent chats

// Several blocks on one home load at once: share one read (and one sync of phone-only chats).
let inflight: Promise<Conversation[]> | null = null;
function loadShared(): Promise<Conversation[]> {
  if (!inflight) inflight = loadConversations().finally(() => { inflight = null; });
  return inflight;
}

/** The person's real conversations, newest first (null while loading). */
export function useRecentChats(limit = 3): Conversation[] | null {
  const [list, setList] = useState<Conversation[] | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () => loadShared()
      .then((all) => { if (alive) setList(all.filter((c) => c.title || c.preview)); })
      .catch(() => { if (alive) setList([]); });
    run();
    const off = subscribe(run);
    return () => { alive = false; off(); };
  }, []);
  return list ? list.slice(0, limit) : null;
}

// ------------------------------------------------------------------------------------------------ examples

const K_HIDDEN = 'snapp.ai.v1.examplesHidden';
let hidden: boolean | null = null;
const exampleListeners: Array<() => void> = [];

async function readHidden(): Promise<boolean> {
  if (hidden === null) {
    try { hidden = (await AsyncStorage.getItem(K_HIDDEN)) === '1'; } catch { hidden = false; }
  }
  return hidden;
}

/** Hide the example content everywhere (this phone). */
export async function clearExamples(): Promise<void> {
  hidden = true;
  exampleListeners.slice().forEach((fn) => fn());
  try { await AsyncStorage.setItem(K_HIDDEN, '1'); } catch { /* storage unavailable */ }
}

/** The cleaned starter content from config.ts (no loading). */
export function useStarter(): Starter {
  return cleanStarter(AI_CONFIG);
}

/** The cleaned starter content and whether its examples show (not cleared, no real chat yet). */
export function useExamples(): { starter: Starter; visible: boolean; clear: () => void } {
  const chats = useRecentChats(1);
  const [isHidden, setHidden] = useState<boolean | null>(hidden);
  useEffect(() => {
    let alive = true;
    readHidden().then((h) => { if (alive) setHidden(h); });
    const fn = () => setHidden(true);
    exampleListeners.push(fn);
    return () => {
      alive = false;
      const i = exampleListeners.indexOf(fn);
      if (i >= 0) exampleListeners.splice(i, 1);
    };
  }, []);
  const clear = useCallback(() => { clearExamples(); }, []);
  const visible = isHidden !== null && chats !== null && examplesVisible({ hidden: isHidden, realChats: chats.length });
  return { starter: cleanStarter(AI_CONFIG), visible, clear };
}

// ------------------------------------------------------------------------------------------------ usage

/** Free messages left today when config.ts sets messagesPerDay. */
export function useUsage(): ReturnType<typeof usageState> {
  const [u, setU] = useState<{ limit: number; left: number | null } | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () => usage().then((x) => { if (alive) setU(x); }).catch(() => undefined);
    run();
    const off = subscribe(run);
    return () => { alive = false; off(); };
  }, []);
  return usageState(u);
}
