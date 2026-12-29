// AI assistant kit: the app's AI client, bound to the app's Snapp proxy (../../api-proxy) and key list (../../keys).
// Use these functions for every AI call in the app (chat, one-shot generators, photo analysis):
//   const r = await runPrompt('Write a birthday message for my sister', { instructions: 'Warm, under 60 words.' });
//   if (r.ok) setText(r.text); else setError(errorMessage(r.error));
// Never call an AI provider with fetch or proxyPost directly: the key name, model choice and error handling live here.
import AsyncStorage from '@react-native-async-storage/async-storage';
import NetInfo from '@react-native-community/netinfo';
import { proxyFetch } from '../../api-proxy';
import * as KEYS from '../../keys';
import { isPreviewPurchases } from '../../purchases';
import { supabase } from '../../supabase';
import { databaseConnected } from './store';
import { AI_CONFIG } from './config';
import { createAiClient } from './client';
import { kitStrings } from './format';
import { ownerFixText, userErrorText } from './messages';
import type { AiError } from './types';

const client = createAiClient(() => AI_CONFIG, {
  call: (req) => proxyFetch(req as any),
  keys: () => KEYS as unknown as Record<string, unknown>,
  storage: {
    getItem: (k) => AsyncStorage.getItem(k),
    setItem: (k, v) => AsyncStorage.setItem(k, v),
    removeItem: (k) => AsyncStorage.removeItem(k),
  },
  online: async () => {
    const state = await NetInfo.fetch();
    // null means unknown (web, first read): try anyway.
    return state.isConnected !== false;
  },
  // Snapp AI first (no key needed); the server says when it is off for this app and the owner's key is used.
  managed: true,
  authToken: async () => {
    if (!databaseConnected()) return null;
    const { data } = await supabase.auth.getSession();
    return data?.session?.access_token || null;
  },
});

/** The next answer for a conversation. */
export const chat = client.chat;
/** A one-shot answer: a prompt, optional extra instructions and an optional photo (base64 JPEG). */
export const runPrompt = client.runPrompt;
/** Whether an AI key exists (no network call). */
export const localStatus = client.localStatus;
/** Check the key with the provider (free model list, nothing is generated or charged). */
export const checkSetup = client.checkSetup;
/** Today's messages and the per-person cap from config.ts. */
export const usage = client.usage;

/**
 * True inside the Snapp preview, where the person looking at the app is its creator: the kit then shows setup help
 * instead of the end-user message.
 */
export const isCreatorPreview: boolean = !!isPreviewPurchases;

/** A friendly line for anyone using the app. */
export function errorMessage(error: AiError): string {
  return userErrorText(error, kitStrings());
}

/** The exact fix for the app's creator, or null. */
export function ownerFixMessage(error: AiError): string | null {
  return ownerFixText(error, kitStrings());
}
