// AI assistant kit: the chat screen. Welcome with the assistant's avatar, a photo button when photos are on, starter
// questions and the labelled example chat from config.ts starter, a smooth message list,
// typing dots, word-by-word reveal of each answer, Markdown, photos, read aloud, copy, share, new answer, report,
// history, and designed states for every failure (no key, wrong key, no credit, offline, provider down).
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Image, KeyboardAvoidingView, Platform, ScrollView, Share, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Speech from 'expo-speech';
import { AI_CONFIG } from './config';
import { K, haptic } from './theme';
import { Avatar, Button, Chip, FadeIn, IconButton, Notice, Press, Sheet, Tint, TypingDots } from './ui';
import { Markdown } from './Markdown';
import { SetupCard } from './SetupCard';
import { AssistantHistory } from './Conversations';
import { ExampleChat } from './blocks';
import { hasAsk, onAsk, takeAsk, useStarter } from './hooks';
import { pickPhoto, type Picked } from './photo';
import { LOCALE_TAG, avatarText, fill, useKitStrings } from './format';
import { chat, checkSetup, isCreatorPreview, localStatus, usage } from './ai';
import { userErrorText, ownerFixText } from './messages';
import { toPlainText } from './mdparse';
import { REVEAL_TICK_MS, revealCuts, tidyPartial } from './reveal';
import {
  loadConversations, loadMessages, newConversation, newId, removeMessage, reportAnswer, saveMessage,
  type ReportReason,
} from './store';
import type { SetupStatus } from './client';
import type { AiError, ChatMessage, Conversation } from './types';

export interface AssistantChatProps {
  /** Open this conversation (from your own history screen). Default: a new chat, or the last one without history. */
  conversationId?: string;
  /** Back button in the header (e.g. navigation.goBack). */
  onBack?: () => void;
  /** Called when the person has used config.messagesPerDay; open your paywall here (usePremium from ../../purchases). */
  onLimitReached?: () => void;
  /** Text to put in the composer (e.g. from a home screen button). */
  initialText?: string;
  /** Adds the top safe-area inset (turn off when the navigator shows a header). Default true. */
  safeTop?: boolean;
  /** Inside a bottom tab navigator the tab bar already covers the bottom inset. Default false. */
  insideTabs?: boolean;
  /** Hide the kit's own header (you draw one). Default false. */
  hideHeader?: boolean;
}

/** An answer that appears word by word. Tapping it shows the rest at once. */
function RevealText({ text, onDone, labels }: { text: string; onDone: () => void; labels: { copy: string; copied: string } }) {
  const cuts = useMemo(() => revealCuts(text), [text]);
  const [n, setN] = useState(0);
  const done = useRef(false);
  useEffect(() => {
    const timer = setInterval(() => {
      setN((v) => {
        if (v + 1 >= cuts.length) {
          clearInterval(timer);
          if (!done.current) {
            done.current = true;
            setTimeout(onDone, 0);
          }
          return cuts.length - 1;
        }
        return v + 1;
      });
    }, REVEAL_TICK_MS);
    return () => clearInterval(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cuts]);
  const finish = () => {
    setN(cuts.length - 1);
    if (!done.current) {
      done.current = true;
      onDone();
    }
  };
  return (
    <Press onPress={finish} feedback="none" scale={false}>
      <Markdown text={tidyPartial(text.slice(0, cuts[n]))} labels={labels} />
    </Press>
  );
}

export function AssistantChat(props: AssistantChatProps) {
  const { s, lang } = useKitStrings();
  const insets = useSafeAreaInsets();
  const creator = isCreatorPreview;
  const cfg = AI_CONFIG;
  const name = cfg.assistantName || 'AI';
  const initials = avatarText(name, cfg.avatar);
  const mdLabels = useMemo(() => ({ copy: s.common.copyCode, copied: s.common.copied }), [s]);
  const starter = useStarter();
  // The greeting, else the starter's welcome line (never the tagline twice).
  const welcomeLine = cfg.greeting || (starter.welcome !== cfg.tagline ? starter.welcome : '');

  const [conv, setConv] = useState<Conversation>(() => newConversation());
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [text, setText] = useState(props.initialText || '');
  const [photo, setPhoto] = useState<Picked | null>(null);
  const [waiting, setWaiting] = useState(false);
  const [revealId, setRevealId] = useState<string | null>(null);
  const [status, setStatus] = useState<SetupStatus | null>(null);
  const [checking, setChecking] = useState(false);
  const [verified, setVerified] = useState(false);
  const [lastError, setLastError] = useState<AiError | null>(null);
  const [speakingId, setSpeakingId] = useState<string | null>(null);
  const [actionsFor, setActionsFor] = useState<ChatMessage | null>(null);
  const [reportFor, setReportFor] = useState<ChatMessage | null>(null);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [attachOpen, setAttachOpen] = useState(false);
  const [showJump, setShowJump] = useState(false);
  const [left, setLeft] = useState<number | null>(null);
  const [shown, setShown] = useState<Record<string, boolean>>({});
  const [toast, setToast] = useState('');
  // iOS: how far the screen sits below the top of the window (a navigator header), so the keyboard never hides the composer.
  const [kbOffset, setKbOffset] = useState(0);
  const screen = useRef<View>(null);
  const kavY = useRef(0);
  const measureTop = useCallback(() => {
    screen.current?.measureInWindow((_x, top) => {
      if (Number.isFinite(top)) setKbOffset(Math.max(0, Math.round(top - kavY.current)));
    });
  }, []);
  const request = useRef(0);
  const list = useRef<FlatList<any>>(null);
  const toastTimer = useRef<any>(null);

  const say = useCallback((msg: string) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2200);
  }, []);

  const refreshUsage = useCallback(async () => {
    const u = await usage();
    setLeft(u.left);
  }, []);

  // ---------------------------------------------------------------------------------------------- setup and load

  const runCheck = useCallback(async () => {
    setChecking(true);
    try {
      const st = await checkSetup();
      setStatus(st);
      setVerified(st.state === 'ready');
      if (st.state === 'ready') {
        setLastError(null);
        haptic.success();
        if (creator) say(s.owner.ready);
      }
    } finally {
      setChecking(false);
    }
  }, [creator, say, s.owner.ready]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const st = await localStatus();
      if (!alive) return;
      setStatus(st);
      // The creator added a key after this build: find it once (free model-list calls, preview only).
      if (st.state === 'no_key' && creator) runCheck();
    })();
    refreshUsage();
    return () => { alive = false; };
  }, [creator, runCheck, refreshUsage]);

  const openConversation = useCallback(async (id: string | null) => {
    setLoaded(false);
    Speech.stop();
    setSpeakingId(null);
    setRevealId(null);
    request.current++;
    setWaiting(false);
    if (!id) {
      setConv(newConversation());
      setMessages([]);
      setLoaded(true);
      return;
    }
    const convs = await loadConversations();
    const found = convs.find((c) => c.id === id);
    setConv(found || { ...newConversation(), id });
    setMessages(await loadMessages(id));
    setLoaded(true);
  }, []);

  useEffect(() => {
    (async () => {
      if (hasAsk()) return startAsk();
      if (props.conversationId) return openConversation(props.conversationId);
      if (!cfg.features.history) {
        const convs = await loadConversations();
        return openConversation(convs[0]?.id || null);
      }
      return openConversation(null);
    })();
    return () => { Speech.stop(); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [props.conversationId]);

  // ---------------------------------------------------------------------------------------------- sending

  const put = useCallback(async (c: Conversation, m: ChatMessage) => {
    setMessages((prev) => {
      const i = prev.findIndex((x) => x.id === m.id);
      if (i >= 0) {
        const next = prev.slice();
        next[i] = m;
        return next;
      }
      return [...prev, m];
    });
    const updated = await saveMessage(c, m, s.history.untitled);
    setConv(updated);
    return updated;
  }, [s.history.untitled]);

  /** Ask for the next answer to `history` (its last message is the person's). */
  const answer = useCallback(async (c: Conversation, history: ChatMessage[], imageBase64?: string | null) => {
    const id = ++request.current;
    setWaiting(true);
    setLastError(null);
    const r = await chat(history, { imageBase64 });
    if (id !== request.current) return; // stopped or the chat changed
    setWaiting(false);
    if (r.ok) {
      const msg: ChatMessage = { id: newId(), role: 'assistant', content: r.text, createdAt: Date.now(), status: 'done', truncated: r.truncated };
      if (cfg.features.reveal) setRevealId(msg.id);
      else haptic.success();
      await put(c, msg);
      refreshUsage();
      if (!verified && creator) setStatus((st) => (st ? { ...st, state: 'ready', ...(r.provider === 'snapp' ? { managed: true } : { provider: r.provider, model: r.model }) } : st));
      return;
    }
    haptic.warning();
    setLastError(r.error);
    if (r.error.kind === 'no_key') {
      setStatus((st) => (st ? { ...st, state: 'no_key' } : st));
      return;
    }
    if (r.error.kind === 'limit' && !r.error.snapp) {
      refreshUsage();
      return;
    }
    await put(c, { id: newId(), role: 'assistant', content: '', createdAt: Date.now(), status: 'error', error: r.error.kind });
  }, [cfg.features.reveal, creator, put, refreshUsage, verified]);

  /** Send the composer (or `raw`). `fresh` starts a new chat with a question handed over from the home. */
  const send = useCallback(async (raw?: string, fresh?: { photo: Picked | null }) => {
    const usePhoto = fresh ? fresh.photo : photo;
    const body = String(raw ?? text).trim();
    if ((!body && !usePhoto) || (!fresh && waiting)) return;
    if (status?.state === 'no_key') {
      // Not set up yet: keep the handed-over question in the composer for later.
      if (fresh) { setText(body); setPhoto(usePhoto); }
      return;
    }
    haptic.tap();
    Speech.stop();
    setSpeakingId(null);
    const userMsg: ChatMessage = { id: newId(), role: 'user', content: body, imageUri: usePhoto?.uri || null, createdAt: Date.now(), status: 'done' };
    const image = usePhoto?.base64 || null;
    setText('');
    setPhoto(null);
    // A failed answer at the end is replaced by this new attempt.
    const base = fresh ? newConversation() : conv;
    const prior = fresh ? [] : messages;
    const clean = prior.filter((m) => m.status !== 'error' && m.status !== 'stopped');
    for (const m of prior) if (m.status === 'error' || m.status === 'stopped') removeMessage(base.id, m.id);
    setMessages(clean);
    const c = await put(base, userMsg);
    list.current?.scrollToOffset({ offset: 0, animated: true });
    await answer(c, [...clean, userMsg], image);
  }, [answer, conv, messages, photo, put, status, text, waiting]);
  const sendRef = useRef(send);
  sendRef.current = send;

  /** A question queued with askAssistant (home blocks): a new chat that asks it. */
  const startAsk = useCallback(async () => {
    const p = takeAsk();
    if (!p) return;
    await openConversation(null);
    if (p.text || p.photo) await sendRef.current(p.text, { photo: p.photo });
  }, [openConversation]);
  useEffect(() => onAsk(() => { startAsk(); }), [startAsk]);

  /** Try the last question again (after an error, a stop, or for a new answer). */
  const retry = useCallback(async (dropLastAnswer: boolean) => {
    let history = messages.filter((m) => m.status !== 'error' && m.status !== 'stopped');
    for (const m of messages) if (m.status === 'error' || m.status === 'stopped') removeMessage(conv.id, m.id);
    if (dropLastAnswer && history.length && history[history.length - 1].role === 'assistant') {
      const last = history[history.length - 1];
      removeMessage(conv.id, last.id);
      history = history.slice(0, -1);
    }
    setMessages(history);
    if (!history.length || history[history.length - 1].role !== 'user') return;
    haptic.tap();
    await answer(conv, history, null);
  }, [answer, conv, messages]);

  const stop = useCallback(() => {
    if (revealId) {
      setRevealId(null);
      return;
    }
    if (!waiting) return;
    request.current++;
    setWaiting(false);
    haptic.select();
    put(conv, { id: newId(), role: 'assistant', content: '', createdAt: Date.now(), status: 'stopped' });
  }, [conv, put, revealId, waiting]);

  const newChat = useCallback(() => {
    haptic.select();
    setHistoryOpen(false);
    openConversation(null);
  }, [openConversation]);

  // ---------------------------------------------------------------------------------------------- message actions

  const plain = (m: ChatMessage) => toPlainText(m.content);
  const copy = async (m: ChatMessage) => {
    try {
      await Clipboard.setStringAsync(plain(m));
      haptic.success();
      say(s.common.copied);
    } catch { /* no clipboard */ }
  };
  const share = async (m: ChatMessage) => {
    try { await Share.share({ message: plain(m) }); } catch { /* cancelled */ }
  };
  const speak = (m: ChatMessage) => {
    if (speakingId === m.id) {
      Speech.stop();
      setSpeakingId(null);
      return;
    }
    Speech.stop();
    setSpeakingId(m.id);
    try {
      Speech.speak(toPlainText(m.content, { forSpeech: true }), {
        language: LOCALE_TAG[lang],
        onDone: () => setSpeakingId(null),
        onStopped: () => setSpeakingId(null),
        onError: () => { setSpeakingId(null); say(s.chat.speechFailed); },
      });
    } catch {
      setSpeakingId(null);
      say(s.chat.speechFailed);
    }
  };

  const pick = async (source: 'camera' | 'library') => {
    setAttachOpen(false);
    const r = await pickPhoto(source);
    if (r.photo) {
      haptic.select();
      setPhoto(r.photo);
    } else if (r.reason === 'denied') say(s.chat.photoNeedsAccess);
    else if (r.reason === 'failed') say(s.chat.photoFailed);
  };

  // ---------------------------------------------------------------------------------------------- derived state

  const noKey = status?.state === 'no_key';
  const limitReached = left === 0;
  const canImages = cfg.features.imageInput && (status ? status.images || status.state !== 'ready' : true);
  const lastAnswerId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i--) if (messages[i].role === 'assistant' && messages[i].status === 'done') return messages[i].id;
    return null;
  }, [messages]);
  const data = useMemo(() => {
    const rows: Array<ChatMessage | { id: '__typing'; role: 'typing' }> = [...messages];
    if (waiting) rows.push({ id: '__typing', role: 'typing' });
    return rows.reverse();
  }, [messages, waiting]);

  // ---------------------------------------------------------------------------------------------- rendering

  const renderMessage = ({ item }: { item: any }) => {
    if (item.role === 'typing') {
      return (
        <FadeIn style={styles.assistantRow}>
          <TypingDots label={fill(s.chat.typing, { name })} />
        </FadeIn>
      );
    }
    const m = item as ChatMessage;
    if (m.role === 'user') {
      return (
        <FadeIn style={styles.userRow} distance={6}>
          <View style={[styles.userBubble, { borderRadius: K.radius.xl }]}>
            <Tint color={K.color.primary} opacity={K.look.accent === 'strong' ? 0.28 : 0.16} radius={K.radius.xl} />
            {m.imageUri ? (
              <Image source={{ uri: m.imageUri }} style={[styles.userImage, { borderRadius: K.radius.lg }]} accessibilityLabel={s.chat.photo} />
            ) : null}
            {m.content ? <Text style={styles.userText} selectable>{m.content}</Text> : null}
          </View>
        </FadeIn>
      );
    }
    if (m.status === 'error') {
      const err: AiError = lastError && lastError.kind === m.error ? lastError : { kind: m.error || 'provider' };
      const fix = creator ? ownerFixText(err, s) : null;
      return (
        <FadeIn style={[styles.assistantRow, { gap: K.space.sm }]}>
          <Notice icon={err.kind === 'offline' ? 'cloud-offline-outline' : err.kind === 'resting' ? 'time-outline' : 'alert-circle-outline'} tone={err.kind === 'resting' ? undefined : 'warning'} text={userErrorText(err, s)} />
          {fix && (err.snapp || err.kind === 'resting') ? <Notice icon="sparkles-outline" text={fix} /> : fix && status ? <SetupCard status={status} onCheck={runCheck} checking={checking} creator error={err} /> : null}
          <Button title={s.common.retry} icon="refresh" variant="secondary" compact onPress={() => retry(false)} style={{ alignSelf: 'flex-start' }} />
        </FadeIn>
      );
    }
    if (m.status === 'stopped') {
      return (
        <View style={[styles.assistantRow, styles.rowInline]}>
          <Text style={styles.muted}>{s.chat.stopped}</Text>
          <Press onPress={() => retry(false)} label={s.common.retry} feedback="select" style={styles.inlineAction}>
            <Ionicons name="refresh" size={15} color={K.color.primary} />
            <Text style={styles.inlineActionText}>{s.common.retry}</Text>
          </Press>
        </View>
      );
    }
    if (m.reported && !shown[m.id]) {
      return (
        <View style={styles.assistantRow}>
          <Notice icon="flag-outline" text={s.chat.reportedNotice}>
            <Press onPress={() => setShown((v) => ({ ...v, [m.id]: true }))} label={s.chat.showAnyway} feedback="select" style={{ marginTop: 6 }}>
              <Text style={styles.inlineActionText}>{s.chat.showAnyway}</Text>
            </Press>
          </Notice>
        </View>
      );
    }
    const isLast = m.id === lastAnswerId;
    const revealing = m.id === revealId;
    const cards = cfg.ui?.style === 'cards';
    return (
      <View style={styles.assistantRow}>
        <Press
          onLongPress={() => { haptic.select(); setActionsFor(m); }}
          feedback="none"
          scale={false}
          style={cards ? [styles.answerCard, { borderRadius: K.radius.lg }] : undefined}
        >
          {revealing ? (
            <RevealText text={m.content} labels={mdLabels} onDone={() => { setRevealId(null); haptic.success(); }} />
          ) : (
            <Markdown text={m.content} labels={mdLabels} />
          )}
        </Press>
        {m.truncated && !revealing ? (
          <View style={[styles.rowInline, { marginTop: 6 }]}>
            <Text style={styles.muted}>{s.chat.truncated}</Text>
            {isLast ? (
              <Press onPress={() => send(s.chat.continuePrompt)} label={s.chat.continue} feedback="select" style={styles.inlineAction}>
                <Text style={styles.inlineActionText}>{s.chat.continue}</Text>
              </Press>
            ) : null}
          </View>
        ) : null}
        {isLast && !revealing && !waiting ? (
          <FadeIn style={styles.actions}>
            <IconButton icon="copy-outline" size={36} color={K.color.textSecondary} label={s.common.copy} onPress={() => copy(m)} />
            {cfg.features.readAloud ? (
              <IconButton icon={speakingId === m.id ? 'stop-circle-outline' : 'volume-medium-outline'} size={36} color={K.color.textSecondary} active={speakingId === m.id} label={speakingId === m.id ? s.common.stopReading : s.common.readAloud} onPress={() => speak(m)} />
            ) : null}
            <IconButton icon="share-outline" size={36} color={K.color.textSecondary} label={s.common.share} onPress={() => share(m)} />
            <IconButton icon="refresh" size={36} color={K.color.textSecondary} label={s.common.regenerate} onPress={() => retry(true)} />
            <IconButton icon="flag-outline" size={36} color={K.color.textSecondary} label={s.common.report} onPress={() => setReportFor(m)} />
          </FadeIn>
        ) : null}
      </View>
    );
  };

  const welcome = (
    <ScrollView contentContainerStyle={styles.welcome} keyboardShouldPersistTaps="handled">
      <FadeIn style={{ alignItems: 'center' }}>
        <Avatar initials={initials} icon={cfg.avatar?.icon} size={starter.exampleChat.length ? 64 : 84} halo />
        <Text style={styles.welcomeName} accessibilityRole="header">{name}</Text>
        {/* The header already shows the tagline; with an example chat below, the space goes to the example. */}
        {cfg.tagline && (props.hideHeader || !starter.exampleChat.length) ? <Text style={styles.welcomeTagline}>{cfg.tagline}</Text> : null}
      </FadeIn>
      {welcomeLine && !noKey ? (
        <FadeIn delay={80} style={[styles.greeting, { borderRadius: K.radius.lg }]}>
          <Markdown text={welcomeLine} labels={mdLabels} />
        </FadeIn>
      ) : null}
      {status && (noKey || (creator && status.state === 'problem')) ? (
        <View style={{ alignSelf: 'stretch', marginTop: K.space.lg }}>
          <SetupCard status={status} onCheck={runCheck} checking={checking} creator={creator} />
          <ExampleChat clearable={false} turns={2} style={{ marginTop: K.space.xl }} />
        </View>
      ) : (
        <>
          {canImages ? (
            <FadeIn delay={100} style={{ alignSelf: 'stretch', marginTop: K.space.lg }}>
              <Button title={starter.photoLabel || s.common.attachPhoto} icon="camera" onPress={() => setAttachOpen(true)} disabled={limitReached} />
            </FadeIn>
          ) : null}
          <ExampleChat onTry={(q) => send(q)} turns={2} style={{ marginTop: K.space.xl }} />
          {cfg.suggestions?.length ? (
            <View style={styles.suggestions}>
              <Text style={styles.sectionLabel}>{s.chat.suggestionsLabel}</Text>
              {cfg.suggestions.slice(0, 6).map((q, i) => (
                <FadeIn key={q} delay={120 + i * 60}>
                  <Chip text={q} icon="arrow-up-outline" onPress={() => send(q)} />
                </FadeIn>
              ))}
            </View>
          ) : null}
          <Text style={styles.disclaimer}>{s.chat.disclaimer}</Text>
        </>
      )}
    </ScrollView>
  );

  const canSend = (!!text.trim() || !!photo) && !waiting && !noKey && !limitReached;
  const bottomPad = props.insideTabs ? K.space.sm : Math.max(insets.bottom, K.space.sm);
  const radius = typeof cfg.ui?.radius === 'number' ? cfg.ui.radius : 24;

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={kbOffset}
      onLayout={(e: any) => { kavY.current = e?.nativeEvent?.layout?.y || 0; measureTop(); }}
    >
      {Platform.OS === 'ios' ? <View ref={screen} pointerEvents="none" style={styles.probe} onLayout={measureTop} /> : null}
      {!props.hideHeader ? (
        <View style={[styles.header, { paddingTop: (props.safeTop === false ? 0 : insets.top) + K.space.sm }]}>
          {props.onBack ? <IconButton icon="chevron-back" label={s.common.close} onPress={props.onBack} /> : null}
          <Avatar initials={initials} icon={cfg.avatar?.icon} size={36} />
          <View style={{ flex: 1 }}>
            <Text style={styles.headerName} numberOfLines={1} accessibilityRole="header">{name}</Text>
            <Text style={[styles.headerSub, waiting && { color: K.color.primary }]} numberOfLines={1}>
              {waiting ? s.chat.thinking : conv.title || cfg.tagline || s.chat.online}
            </Text>
          </View>
          {messages.length ? <IconButton icon="create-outline" label={s.common.newChat} onPress={newChat} /> : null}
          {cfg.features.history ? <IconButton icon="time-outline" label={s.common.history} onPress={() => setHistoryOpen(true)} /> : null}
        </View>
      ) : null}

      <View style={{ flex: 1 }}>
        {loaded && messages.length === 0 && !waiting ? welcome : (
          <FlatList
            ref={list}
            inverted
            data={data}
            keyExtractor={(m: { id: string }) => m.id}
            renderItem={renderMessage}
            contentContainerStyle={styles.listContent}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="interactive"
            ListHeaderComponent={noKey && status ? (
              <View style={{ marginBottom: K.space.md }}>
                <SetupCard status={status} onCheck={runCheck} checking={checking} creator={creator} />
              </View>
            ) : null}
            onScroll={(e: any) => setShowJump(e.nativeEvent.contentOffset.y > 480)}
            scrollEventThrottle={100}
            initialNumToRender={12}
            windowSize={9}
          />
        )}
        {showJump && messages.length ? (
          <FadeIn style={styles.jumpWrap}>
            <Press onPress={() => list.current?.scrollToOffset({ offset: 0, animated: true })} label={s.common.jumpToLatest} style={[styles.jump, K.shadow]}>
              <Ionicons name="arrow-down" size={16} color={K.color.text} />
              <Text style={styles.jumpText}>{s.common.jumpToLatest}</Text>
            </Press>
          </FadeIn>
        ) : null}
        {toast ? (
          <FadeIn style={styles.toastWrap}>
            <View style={[styles.toast, K.shadow]}><Text style={styles.toastText}>{toast}</Text></View>
          </FadeIn>
        ) : null}
      </View>

      {limitReached ? (
        <View style={styles.limitBox}>
          <Notice icon="hourglass-outline" text={fill(s.errors.limit, { n: cfg.messagesPerDay })} />
          {props.onLimitReached ? <Button title={s.chat.unlock} icon="sparkles" onPress={props.onLimitReached} style={{ marginTop: K.space.sm }} /> : null}
        </View>
      ) : null}

      {!noKey ? (
        <View style={[styles.composerWrap, { paddingBottom: bottomPad }]}>
          {left !== null && left > 0 && left <= 5 ? <Text style={styles.left}>{fill(s.chat.leftToday, { n: left })}</Text> : null}
          {photo ? (
            <FadeIn style={styles.photoPreview}>
              <Image source={{ uri: photo.uri }} style={[styles.photoThumb, { borderRadius: K.radius.md }]} accessibilityLabel={s.chat.photo} />
              <View style={styles.photoRemove}>
                <IconButton icon="close" size={28} label={s.common.removePhoto} onPress={() => setPhoto(null)} />
              </View>
            </FadeIn>
          ) : null}
          <View style={[styles.composer, { borderRadius: radius }]}>
            {canImages ? (
              <Press onPress={() => setAttachOpen(true)} disabled={waiting || limitReached} label={s.common.attachPhoto} feedback="select"
                style={[styles.send, { opacity: waiting || limitReached ? 0.4 : 1, overflow: 'hidden' }]}>
                <Tint color={K.color.primary} opacity={K.look.tint + 0.06} radius={20} />
                <Ionicons name="camera" size={20} color={K.color.primary} />
              </Press>
            ) : <View style={{ width: 8 }} />}
            <TextInput
              value={text}
              onChangeText={setText}
              placeholder={fill(s.chat.placeholder, { name })}
              placeholderTextColor={K.color.muted}
              style={styles.input}
              multiline
              maxLength={6000}
              editable={!limitReached}
              accessibilityLabel={fill(s.chat.placeholder, { name })}
            />
            {waiting || revealId ? (
              <Press onPress={stop} label={s.common.stop} style={[styles.send, { backgroundColor: K.color.text }]}>
                <View style={[styles.stopSquare, { backgroundColor: K.color.background }]} />
              </Press>
            ) : (
              <Press onPress={() => send()} disabled={!canSend} label={s.common.send} style={[styles.send, { backgroundColor: K.color.primary, opacity: canSend ? 1 : 0.35 }]}>
                <Ionicons name="arrow-up" size={20} color={K.color.onPrimary} />
              </Press>
            )}
          </View>
        </View>
      ) : <View style={{ height: bottomPad }} />}

      <Sheet visible={attachOpen} onClose={() => setAttachOpen(false)} title={s.common.attachPhoto} closeLabel={s.common.close}>
        <View style={{ gap: K.space.sm }}>
          <Button title={s.common.takePhoto} icon="camera-outline" variant="secondary" onPress={() => pick('camera')} />
          <Button title={s.common.choosePhoto} icon="images-outline" variant="secondary" onPress={() => pick('library')} />
        </View>
      </Sheet>

      <Sheet visible={!!actionsFor} onClose={() => setActionsFor(null)} closeLabel={s.common.close}>
        {actionsFor ? (
          <View style={{ gap: K.space.sm }}>
            <Button title={s.common.copy} icon="copy-outline" variant="secondary" onPress={() => { copy(actionsFor); setActionsFor(null); }} />
            {cfg.features.readAloud ? <Button title={s.common.readAloud} icon="volume-medium-outline" variant="secondary" onPress={() => { speak(actionsFor); setActionsFor(null); }} /> : null}
            <Button title={s.common.share} icon="share-outline" variant="secondary" onPress={() => { share(actionsFor); setActionsFor(null); }} />
            <Button title={s.common.report} icon="flag-outline" variant="secondary" onPress={() => { setReportFor(actionsFor); setActionsFor(null); }} />
          </View>
        ) : null}
      </Sheet>

      <ReportSheet
        message={reportFor}
        onClose={() => setReportFor(null)}
        onSubmit={async (reason, note) => {
          if (!reportFor) return;
          const outcome = await reportAnswer(conv, reportFor, reason, note);
          setMessages((prev) => prev.map((x) => (x.id === reportFor.id ? { ...x, reported: true } : x)));
          setReportFor(null);
          say(outcome === 'sent' ? s.report.sent : outcome === 'emailed' ? s.report.emailed : outcome === 'failed' ? s.report.failed : s.report.savedLocal);
        }}
      />

      {cfg.features.history ? (
        <Sheet visible={historyOpen} onClose={() => setHistoryOpen(false)} title={s.history.title} closeLabel={s.common.close}>
          <AssistantHistory
            asScreen={false}
            activeId={conv.id}
            onOpen={(id) => { setHistoryOpen(false); openConversation(id); }}
            onNew={newChat}
          />
        </Sheet>
      ) : null}
    </KeyboardAvoidingView>
  );
}

/** The "Report this answer" sheet. */
function ReportSheet({ message, onClose, onSubmit }: { message: ChatMessage | null; onClose: () => void; onSubmit: (reason: ReportReason, note: string) => Promise<void> }) {
  const { s } = useKitStrings();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [note, setNote] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (message) {
      setReason(null);
      setNote('');
    }
  }, [message]);
  const reasons: ReportReason[] = ['harmful', 'wrong', 'offensive', 'sexual', 'privacy', 'other'];
  return (
    <Sheet visible={!!message} onClose={onClose} title={s.report.title} closeLabel={s.common.close}>
      <Text style={styles.reportBody}>{s.report.body}</Text>
      <View style={{ gap: 8, marginTop: K.space.md }}>
        {reasons.map((r) => (
          <Press key={r} onPress={() => setReason(r)} role="radio" selected={reason === r} feedback="select" label={s.report[r]}
            style={[styles.reason, { borderRadius: K.radius.md }, reason === r && { borderColor: K.color.primary }]}>
            {reason === r ? <Tint color={K.color.primary} opacity={0.1} radius={K.radius.md} /> : null}
            <Ionicons name={reason === r ? 'radio-button-on' : 'radio-button-off'} size={20} color={reason === r ? K.color.primary : K.color.muted} />
            <Text style={styles.reasonText}>{s.report[r]}</Text>
          </Press>
        ))}
      </View>
      <TextInput
        value={note}
        onChangeText={setNote}
        placeholder={s.report.note}
        placeholderTextColor={K.color.muted}
        multiline
        maxLength={1000}
        style={[styles.reportNote, { borderRadius: K.radius.md }]}
        accessibilityLabel={s.report.note}
      />
      <Button
        title={s.report.submit}
        icon="flag"
        disabled={!reason}
        loading={busy}
        onPress={async () => {
          if (!reason) return;
          setBusy(true);
          try { await onSubmit(reason, note); } finally { setBusy(false); }
        }}
        style={{ marginTop: K.space.md }}
      />
    </Sheet>
  );
}

export default AssistantChat;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: K.color.background },
  probe: { position: 'absolute', top: 0, left: 0, width: 1, height: 1 },
  header: {
    flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: K.space.md, paddingBottom: K.space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: K.color.divider, backgroundColor: K.color.background,
  },
  headerName: { fontSize: K.font.lg, fontWeight: K.weight.bold, color: K.color.text, fontFamily: K.heading },
  headerSub: { fontSize: K.font.sm, color: K.color.textSecondary, marginTop: 1 },
  listContent: { paddingHorizontal: K.space.md, paddingVertical: K.space.md, gap: K.space.md },
  userRow: { alignItems: 'flex-end', marginVertical: 4 },
  userBubble: { maxWidth: '86%', paddingHorizontal: 16, paddingVertical: 11, overflow: 'hidden', backgroundColor: K.color.surface, gap: 8 },
  userText: { fontSize: 16.5, lineHeight: 23, color: K.color.text },
  userImage: { width: 200, height: 200, backgroundColor: K.color.sunken },
  assistantRow: { alignSelf: 'stretch', marginVertical: 4 },
  answerCard: { backgroundColor: K.color.card, borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border, padding: K.space.md },
  actions: { flexDirection: 'row', alignItems: 'center', gap: 2, marginTop: 6, marginLeft: -8 },
  rowInline: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 8 },
  inlineAction: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 36, paddingHorizontal: 6 },
  inlineActionText: { fontSize: K.font.md, color: K.color.primary, fontWeight: K.weight.semibold },
  muted: { fontSize: K.font.sm, color: K.color.muted },
  // Bottom room so the last example line scrolls fully clear of the composer.
  welcome: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: K.space.lg, paddingTop: K.space.lg, paddingBottom: K.space.xxl },
  welcomeName: { marginTop: K.space.sm, fontSize: K.font.display, fontWeight: K.weight.bold, color: K.color.text, letterSpacing: -0.4, textAlign: 'center', fontFamily: K.heading },
  welcomeTagline: { marginTop: 6, fontSize: K.font.lg, lineHeight: 22, color: K.color.textSecondary, textAlign: 'center', maxWidth: 320 },
  greeting: { alignSelf: 'stretch', marginTop: K.space.lg, padding: K.space.md, backgroundColor: K.color.surface },
  suggestions: { alignSelf: 'stretch', gap: 8, marginTop: K.space.xl },
  sectionLabel: { fontSize: K.font.sm, fontWeight: K.weight.bold, color: K.color.muted, letterSpacing: 0.5, marginBottom: 2 },
  disclaimer: { marginTop: K.space.lg, fontSize: K.font.xs, color: K.color.muted, textAlign: 'center' },
  // The composer sits below the list, never over it; the line marks where the scrolled content ends.
  composerWrap: { paddingHorizontal: K.space.md, paddingTop: K.space.sm, backgroundColor: K.color.background, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: K.color.divider },
  composer: {
    flexDirection: 'row', alignItems: 'flex-end', backgroundColor: K.color.surface, borderWidth: StyleSheet.hairlineWidth,
    borderColor: K.color.border, paddingVertical: 4, paddingHorizontal: 4, minHeight: 52,
  },
  input: { flex: 1, fontSize: 16.5, lineHeight: 22, color: K.color.text, maxHeight: 140, paddingTop: Platform.OS === 'ios' ? 11 : 8, paddingBottom: Platform.OS === 'ios' ? 11 : 8, paddingHorizontal: 6 },
  send: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', margin: 2 },
  stopSquare: { width: 13, height: 13, borderRadius: 3 },
  left: { fontSize: K.font.xs, color: K.color.muted, textAlign: 'center', marginBottom: 6 },
  photoPreview: { alignSelf: 'flex-start', marginBottom: 8 },
  photoThumb: { width: 76, height: 76, backgroundColor: K.color.sunken },
  photoRemove: { position: 'absolute', top: -10, right: -10, backgroundColor: K.color.surface, borderRadius: 14 },
  limitBox: { paddingHorizontal: K.space.md, paddingTop: K.space.sm },
  jumpWrap: { position: 'absolute', bottom: 12, alignSelf: 'center' },
  jump: { flexDirection: 'row', alignItems: 'center', gap: 6, backgroundColor: K.color.surface, paddingHorizontal: 14, minHeight: 36, borderRadius: 18, borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border },
  jumpText: { fontSize: K.font.sm, fontWeight: K.weight.semibold, color: K.color.text },
  toastWrap: { position: 'absolute', bottom: 60, alignSelf: 'center', maxWidth: '90%' },
  toast: { backgroundColor: K.color.text, paddingHorizontal: 16, paddingVertical: 10, borderRadius: 20 },
  toastText: { color: K.color.background, fontSize: K.font.md, fontWeight: K.weight.medium, textAlign: 'center' },
  reportBody: { fontSize: K.font.md, lineHeight: 20, color: K.color.textSecondary },
  reason: { flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 48, paddingHorizontal: 12, borderWidth: 1, borderColor: K.color.border, overflow: 'hidden' },
  reasonText: { fontSize: K.font.lg, color: K.color.text },
  reportNote: { marginTop: K.space.md, minHeight: 72, backgroundColor: K.color.sunken, color: K.color.text, fontSize: K.font.md, padding: 12, textAlignVertical: 'top' },
});
