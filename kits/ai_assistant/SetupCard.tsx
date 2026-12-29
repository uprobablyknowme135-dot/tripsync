// AI assistant kit: the setup card. Only the app's creator (inside the Snapp preview) sees it, in plain words: which
// key to add, where to get it and where to paste it in Snapp. People using the app only see a friendly "not set up
// yet" line, never provider, key or model names.
import React, { useState } from 'react';
import { Linking, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { AI_CONFIG } from './config';
import { K, haptic } from './theme';
import { Button, FadeIn, Notice, Press, Tint } from './ui';
import { fill, useKitStrings } from './format';
import { PROVIDERS } from './providers';
import { ownerFixLink, ownerFixText, setupProviders, setupSteps, userErrorText } from './messages';
import type { SetupStatus } from './client';
import type { AiError, ProviderId } from './types';

export interface SetupCardProps {
  status: SetupStatus;
  /** Re-check the key (free model list call). */
  onCheck: () => void;
  checking?: boolean;
  /** true inside the Snapp preview (the creator is looking). */
  creator: boolean;
  /** A failed answer to explain (a key exists but did not work). */
  error?: AiError | null;
}

export function SetupCard(props: SetupCardProps) {
  const { s } = useKitStrings();
  const configured = AI_CONFIG.provider !== 'auto' ? AI_CONFIG.provider : undefined;
  const firstFound = props.status.found[0]?.provider;
  const [provider, setProvider] = useState<ProviderId>(props.status.provider || configured || firstFound || 'openai');
  const [copied, setCopied] = useState(false);
  const error = props.error || props.status.error || null;
  const noKey = props.status.state === 'no_key' && !error;

  const userLine = noKey ? s.errors.no_key : error ? userErrorText(error, s) : s.errors.no_key;
  if (!props.creator) {
    return (
      <FadeIn>
        <Notice icon="time-outline" text={userLine} />
      </FadeIn>
    );
  }

  const p = PROVIDERS[provider];
  const existing = props.status.found.find((f) => f.provider === provider);
  const keyName = AI_CONFIG.keyName || existing?.name || p.canonical;
  const steps = setupSteps(provider, s, keyName);
  const fix = error ? ownerFixText(error, s) : null;
  const fixLink = error ? ownerFixLink(error) : null;
  const emptyKey = props.status.found.find((f) => f.issue === 'empty');

  const copyName = async () => {
    try {
      await Clipboard.setStringAsync(keyName);
      haptic.success();
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* no clipboard */ }
  };

  return (
    <FadeIn style={[styles.card, { borderRadius: K.radius.lg }]}>
      <View style={styles.badge}>
        <Tint color={K.color.primary} opacity={0.12} radius={K.radius.full} />
        <Ionicons name="construct-outline" size={13} color={K.color.primary} />
        <Text style={styles.badgeText}>{s.owner.badge}</Text>
      </View>
      <Text style={styles.title} accessibilityRole="header">{s.owner.title}</Text>

      {fix ? (
        <View style={{ gap: K.space.sm }}>
          <Notice icon="alert-circle-outline" tone="warning" text={fix} />
          {fixLink ? (
            <Button
              title={fixLink.kind === 'billing' ? s.owner.addCredit : s.owner.getKey}
              icon="open-outline"
              variant="secondary"
              compact
              onPress={() => Linking.openURL(fixLink.url).catch(() => undefined)}
            />
          ) : null}
        </View>
      ) : (
        <>
          <Text style={styles.body}>{s.owner.body}</Text>
          {props.status.state === 'no_key' ? <Text style={styles.muted}>{s.owner.noKeyFound}</Text> : null}
          <Text style={styles.label}>{s.owner.providerLabel}</Text>
          <View style={styles.providers}>
            {setupProviders(configured).map((id, i) => (
              <Press key={id} onPress={() => setProvider(id)} feedback="select" role="radio" selected={id === provider} label={PROVIDERS[id].label}
                style={[styles.providerChip, { borderRadius: K.radius.full }, id === provider && { borderColor: K.color.primary }]}>
                {id === provider ? <Tint color={K.color.primary} opacity={0.12} radius={K.radius.full} /> : null}
                <Text style={[styles.providerText, id === provider && { color: K.color.primary }]}>{PROVIDERS[id].label}</Text>
                {i === 0 && !configured ? <Text style={styles.recommended}>{s.owner.recommended}</Text> : null}
              </Press>
            ))}
          </View>
          <View style={{ gap: 10, marginTop: K.space.sm }}>
            {steps.map((step, i) => (
              <View key={i} style={styles.step}>
                <View style={styles.stepNum}><Text style={styles.stepNumText}>{i + 1}</Text></View>
                <Text style={styles.stepText}>{step}</Text>
              </View>
            ))}
          </View>
          <View style={[styles.keyRow, { borderRadius: K.radius.md }]}>
            <Text style={styles.keyName} selectable numberOfLines={1}>{keyName}</Text>
            <Press onPress={copyName} label={s.owner.copyName} feedback="none" style={styles.copyBtn}>
              <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={16} color={K.color.primary} />
              <Text style={styles.copyText}>{copied ? s.common.copied : s.owner.copyName}</Text>
            </Press>
          </View>
          {p.keyPrefix ? <Text style={styles.muted}>{`${p.label}: ${p.keyPrefix}...`}</Text> : null}
          <Button title={s.owner.getKey} icon="open-outline" variant="secondary" compact onPress={() => Linking.openURL(p.keyUrl).catch(() => undefined)} style={{ marginTop: K.space.sm }} />
        </>
      )}

      {emptyKey ? <Notice icon="key-outline" tone="warning" text={fill(s.owner.emptyKey, { keyName: emptyKey.name, environment: s.snapp.environment })} /> : null}
      {props.status.exposed && props.status.keyName ? (
        <Notice icon="warning-outline" tone="danger" text={fill(s.owner.exposed, { keyName: props.status.keyName, environment: s.snapp.environment })} />
      ) : null}

      <Button title={props.checking ? s.owner.checking : s.owner.checkAgain} icon="refresh" loading={props.checking} onPress={props.onCheck} style={{ marginTop: K.space.sm }} />
      {noKey ? <Text style={[styles.muted, { textAlign: 'center' }]}>{s.owner.endUsers}</Text> : null}
    </FadeIn>
  );
}

/** One plain line for the creator once the key works (no provider, key or model names). */
export function SetupReady({ status }: { status: SetupStatus }) {
  const { s } = useKitStrings();
  if (status.state !== 'ready') return null;
  return (
    <FadeIn>
      <Notice icon="checkmark-circle-outline" text={s.owner.ready} />
    </FadeIn>
  );
}

export default SetupCard;

const styles = StyleSheet.create({
  card: { backgroundColor: K.color.card, borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border, padding: K.space.md, gap: K.space.sm, overflow: 'hidden', ...K.shadow },
  badge: { flexDirection: 'row', alignItems: 'center', alignSelf: 'flex-start', gap: 6, paddingHorizontal: 10, height: 26, borderRadius: 13, overflow: 'hidden' },
  badgeText: { fontSize: K.font.xs, fontWeight: K.weight.bold, color: K.color.primary, letterSpacing: 0.3 },
  title: { fontSize: K.font.xl, fontWeight: K.weight.bold, color: K.color.text, fontFamily: K.heading },
  body: { fontSize: K.font.md, lineHeight: 21, color: K.color.textSecondary },
  muted: { fontSize: K.font.sm, lineHeight: 18, color: K.color.muted },
  label: { fontSize: K.font.sm, fontWeight: K.weight.bold, color: K.color.muted, letterSpacing: 0.5, marginTop: K.space.sm },
  providers: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  providerChip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, borderWidth: 1, borderColor: K.color.border, overflow: 'hidden' },
  providerText: { fontSize: K.font.md, fontWeight: K.weight.semibold, color: K.color.text },
  recommended: { fontSize: K.font.xs, color: K.color.success, fontWeight: K.weight.bold },
  step: { flexDirection: 'row', alignItems: 'flex-start', gap: 10 },
  stepNum: { width: 24, height: 24, borderRadius: 12, backgroundColor: K.color.primary, alignItems: 'center', justifyContent: 'center', marginTop: 1 },
  stepNumText: { color: K.color.onPrimary, fontSize: K.font.sm, fontWeight: K.weight.bold },
  stepText: { flex: 1, fontSize: K.font.md, lineHeight: 21, color: K.color.text },
  keyRow: { flexDirection: 'row', alignItems: 'center', backgroundColor: K.color.sunken, paddingLeft: 12, marginTop: K.space.sm, minHeight: 48 },
  keyName: { flex: 1, fontFamily: K.mono, fontSize: K.font.md, color: K.color.text, fontWeight: K.weight.semibold },
  copyBtn: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 44, paddingHorizontal: 12 },
  copyText: { fontSize: K.font.sm, color: K.color.primary, fontWeight: K.weight.semibold },
});
