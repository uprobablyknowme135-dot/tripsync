// AI assistant kit: building blocks for the app's own home, so each app puts first what its request is about (a
// photo-first plant care helper, a chat-first travel planner). Every block follows config.ts (starter content, features,
// ui.personality and ui.accent) and the theme; none of them shows provider, key or model names.
//   <AskCard onAsked={() => navigation.navigate('Chat')} />            big ask field with a photo button
//   <QuickActions onAsked={...} layout="tiles" />                         starter.quickActions
//   <ExampleCards onAsked={...} />                                        starter.exampleCards, labelled as examples
//   <ExampleCards always title="" onAsked={...} />                       the same cards on a results page
//   <RecentChats onOpen={(id) => navigation.navigate('Chat', { id })} />  hidden until there is a real chat
//   <UsagePill />                                                         only when messagesPerDay is set
import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, View } from 'react-native';
import type { StyleProp, ViewStyle } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { AI_CONFIG } from './config';
import { K, haptic } from './theme';
import { Avatar, Button, FadeIn, Press, Sheet, Tint, iconName, type IconName } from './ui';
import { Markdown } from './Markdown';
import { avatarText, dayLabel, fill, upperIn, useKitStrings } from './format';
import { pickPhoto } from './photo';
import { askAssistant, useExamples, useRecentChats, useStarter, useUsage } from './hooks';
import type { ExampleCard, QuickAction } from './types';

const L = K.look;
const cfg = AI_CONFIG;

// ------------------------------------------------------------------------------------------------ surface

/** A card in the app's look: soft and thin-lined (calm) or flat with a thick outline (bold; only the hero gets a solid shadow block). */
export function Surface({ children, hero = false, style, padded = true }: { children: React.ReactNode; hero?: boolean; style?: StyleProp<ViewStyle>; padded?: boolean }) {
  const solid = hero && L.heroFill === 'solid';
  const r = K.radius.lg;
  const offset = hero ? L.hardShadow : 0;
  const card = (
    <View
      style={[
        { borderRadius: r, borderWidth: L.border, borderColor: solid && !L.strongOutline ? K.color.primary : K.color.outline, backgroundColor: solid ? K.color.primary : K.color.card },
        padded && { padding: K.space.md },
        !L.strongOutline && K.shadow,
        style,
      ]}
    >
      {hero && !solid ? <Tint color={K.color.primary} opacity={L.tint} radius={r} /> : null}
      {children}
    </View>
  );
  if (!offset) return card;
  return (
    <View style={{ paddingRight: offset, paddingBottom: offset }}>
      <View pointerEvents="none" style={{ position: 'absolute', left: offset, top: offset, right: 0, bottom: 0, borderRadius: r, backgroundColor: K.color.outline }} />
      {card}
    </View>
  );
}

/** The small "Example" tag. */
export function ExampleTag({ onSolid = false }: { onSolid?: boolean }) {
  const { s } = useKitStrings();
  return (
    <View style={[styles.tag, { borderColor: onSolid ? K.color.onPrimary : K.color.outline }]}>
      <Text style={[styles.tagText, { color: onSolid ? K.color.onPrimary : K.color.textSecondary }]}>{s.examples.label}</Text>
    </View>
  );
}

function SectionHead({ title, right }: { title: string; right?: React.ReactNode }) {
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle} accessibilityRole="header">{title}</Text>
      {right}
    </View>
  );
}

function ClearLink({ onPress }: { onPress: () => void }) {
  const { s } = useKitStrings();
  return (
    <Press onPress={onPress} label={s.examples.clear} feedback="select" style={styles.link}>
      <Text style={styles.linkText}>{s.examples.clear}</Text>
    </Press>
  );
}

// ------------------------------------------------------------------------------------------------ photo then ask

/** Take or choose a photo, then hand the question and the photo to the chat. */
function usePhotoAsk(onAsked: () => void) {
  const { s } = useKitStrings();
  const [askText, setAskText] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const start = (text: string) => { setProblem(''); setAskText(text); };
  const choose = async (source: 'camera' | 'library') => {
    const text = askText || '';
    setAskText(null);
    const r = await pickPhoto(source);
    if (r.photo) {
      haptic.select();
      askAssistant(text, r.photo);
      onAsked();
    } else if (r.reason !== 'cancelled') {
      setProblem(r.reason === 'denied' ? s.chat.photoNeedsAccess : s.chat.photoFailed);
    }
  };
  const sheet = (
    <Sheet visible={askText !== null} onClose={() => setAskText(null)} title={s.common.attachPhoto} closeLabel={s.common.close}>
      <View style={{ gap: K.space.sm }}>
        <Button title={s.common.takePhoto} icon="camera-outline" variant="secondary" onPress={() => choose('camera')} />
        <Button title={s.common.choosePhoto} icon="images-outline" variant="secondary" onPress={() => choose('library')} />
      </View>
    </Sheet>
  );
  return { start, sheet, problem };
}

// ------------------------------------------------------------------------------------------------ ask card

export interface AskCardProps {
  /** Called after the question is queued: open the chat page here (navigation.navigate('Chat')). */
  onAsked: () => void;
  /** Big heading. Default: starter.welcome. */
  title?: string;
  /** Line under it. Default: the tagline. */
  subtitle?: string;
  /** Default: starter.placeholder. */
  placeholder?: string;
  /** Default: starter.photoLabel. */
  photoLabel?: string;
  /** Photo button first and large. Default: on when photos are on and starter.photoLabel is set. */
  photoFirst?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** The hero of an AI home: the assistant's name, a welcome line, a field to type and a photo button. */
export function AskCard(props: AskCardProps) {
  const { s } = useKitStrings();
  const starter = useStarter();
  const [text, setText] = useState('');
  const photo = usePhotoAsk(props.onAsked);
  const name = cfg.assistantName || 'AI';
  const photos = !!cfg.features.imageInput;
  const photoFirst = photos && (props.photoFirst ?? !!starter.photoLabel);
  const solid = L.heroFill === 'solid';
  const fg = solid ? K.color.onPrimary : K.color.text;
  const fg2 = solid ? K.color.onPrimary : K.color.textSecondary;
  const title = props.title ?? starter.welcome;
  const subtitle = props.subtitle ?? (cfg.tagline !== title ? cfg.tagline : '');
  const photoTitle = props.photoLabel || starter.photoLabel || s.common.attachPhoto;

  const submit = () => {
    const q = text.trim();
    haptic.tap();
    if (q) askAssistant(q);
    setText('');
    props.onAsked();
  };

  const photoButton = photos ? (
    <Press onPress={() => photo.start(text.trim())} label={photoTitle} style={[
      styles.photoBtn,
      { borderRadius: K.radius.full, borderWidth: L.border, borderColor: solid ? K.color.outline : K.color.primary },
      photoFirst ? { backgroundColor: solid ? K.color.background : K.color.primary } : { backgroundColor: 'transparent' },
    ]}>
      <Ionicons name="camera" size={photoFirst ? 22 : 18} color={photoFirst ? (solid ? K.color.text : K.color.onPrimary) : solid ? K.color.onPrimary : K.color.primary} />
      <Text numberOfLines={3} style={[styles.photoText, photoFirst && { fontSize: K.font.lg }, { color: photoFirst ? (solid ? K.color.text : K.color.onPrimary) : solid ? K.color.onPrimary : K.color.primary }]}>{photoTitle}</Text>
    </Press>
  ) : null;

  const field = (
    <View style={[styles.field, { borderRadius: K.radius.md, borderWidth: L.border, borderColor: K.color.outline }]}>
      <TextInput
        value={text}
        onChangeText={setText}
        placeholder={props.placeholder || starter.placeholder || fill(s.chat.placeholder, { name })}
        placeholderTextColor={K.color.muted}
        style={styles.fieldInput}
        multiline
        maxLength={2000}
        accessibilityLabel={props.placeholder || starter.placeholder || fill(s.chat.placeholder, { name })}
      />
      <Press onPress={submit} label={text.trim() ? s.home.ask : s.home.start} style={[styles.fieldSend, { backgroundColor: K.color.primary }]}>
        <Ionicons name="arrow-up" size={20} color={K.color.onPrimary} />
      </Press>
    </View>
  );

  return (
    <FadeIn style={props.style}>
      <Surface hero>
        <View style={styles.badge}>
          <Avatar initials={avatarText(name, cfg.avatar)} icon={cfg.avatar?.icon} size={26} inverse={solid} />
          <Text style={[styles.badgeText, { color: fg }]} numberOfLines={1}>{name}</Text>
        </View>
        {title ? <Text style={[styles.heroTitle, { color: fg }]} accessibilityRole="header">{title}</Text> : null}
        {subtitle ? <Text style={[styles.heroSub, { color: fg2 }]}>{subtitle}</Text> : null}
        <View style={{ gap: K.space.sm, marginTop: K.space.md }}>
          {photoFirst ? photoButton : null}
          {field}
          {!photoFirst ? photoButton : null}
        </View>
        {photo.problem ? <Text style={[styles.problem, { color: fg2 }]}>{photo.problem}</Text> : null}
      </Surface>
      {photo.sheet}
    </FadeIn>
  );
}

// ------------------------------------------------------------------------------------------------ quick actions

export interface QuickActionsProps {
  onAsked: () => void;
  /** 'tiles' (a 2-column grid with icons) or 'chips' (a wrapping row). Default 'tiles'. */
  layout?: 'tiles' | 'chips';
  /** Section heading; '' for none. Default "Quick start". */
  title?: string;
  /** Default: starter.quickActions (or the suggestions). */
  actions?: QuickAction[];
  style?: StyleProp<ViewStyle>;
}

export function QuickActions(props: QuickActionsProps) {
  const { s } = useKitStrings();
  const starter = useStarter();
  const photo = usePhotoAsk(props.onAsked);
  const actions = (props.actions || starter.quickActions).filter((a) => !a.photo || cfg.features.imageInput);
  if (!actions.length) return null;
  const run = (a: QuickAction) => {
    if (a.photo) return photo.start(a.ask);
    askAssistant(a.ask);
    props.onAsked();
  };
  const tiles = props.layout !== 'chips';
  const title = props.title ?? s.home.quick;
  return (
    <View style={props.style}>
      {title ? <SectionHead title={title} /> : null}
      <View style={tiles ? styles.tiles : styles.chips}>
        {actions.map((a, i) => (
          <FadeIn key={`${a.label}-${i}`} delay={60 + i * 50} style={tiles ? styles.tileWrap : undefined}>
            {tiles ? (
              <Press onPress={() => run(a)} label={a.label} feedback="select">
                <Surface style={styles.tile}>
                  <View style={[styles.iconDisc, { borderRadius: K.radius.md }]}>
                    <Tint color={K.color.primary} opacity={L.tint + 0.04} radius={K.radius.md} />
                    <Ionicons name={iconName(a.icon, a.photo ? 'camera-outline' : 'chatbubble-ellipses-outline')} size={20} color={K.color.primary} />
                  </View>
                  <Text style={styles.tileText} numberOfLines={2}>{a.label}</Text>
                </Surface>
              </Press>
            ) : (
              <Press onPress={() => run(a)} label={a.label} feedback="select" style={[styles.chip, { borderRadius: K.radius.full, borderWidth: L.border, borderColor: K.color.outline }]}>
                <Tint color={K.color.primary} opacity={L.tint} radius={K.radius.full} />
                <Ionicons name={iconName(a.icon, a.photo ? 'camera-outline' : 'arrow-up-outline')} size={15} color={K.color.primary} />
                <Text style={styles.chipText} numberOfLines={1}>{a.label}</Text>
              </Press>
            )}
          </FadeIn>
        ))}
      </View>
      {photo.problem ? <Text style={styles.problem}>{photo.problem}</Text> : null}
      {photo.sheet}
    </View>
  );
}

// ------------------------------------------------------------------------------------------------ result cards

export interface ResultCardProps {
  title: string;
  /** Short Markdown. */
  body: string;
  /** A small label above the title ("Packing list", "Diagnosis"). */
  tag?: string;
  /** Up to 3 short facts under the body; the first one is highlighted ("You have 9 of 12", "25 min", "Easy"). */
  tags?: string[];
  icon?: string;
  /** Shows the "Example" tag. */
  example?: boolean;
  onPress?: () => void;
  /** A footer link when the card is pressable ("Get the full answer"). */
  cta?: string;
  style?: StyleProp<ViewStyle>;
}

/** A result in the app's look: for runPrompt results on your own screens, a results page and the example cards. */
export function ResultCard(props: ResultCardProps) {
  const { s, lang } = useKitStrings();
  const labels = { copy: s.common.copyCode, copied: s.common.copied };
  const tags = (props.tags || []).map((t) => String(t || '').trim()).filter(Boolean).slice(0, 3);
  const inner = (
    <Surface style={props.style}>
      <View style={styles.resultTop}>
        <View style={[styles.iconDisc, { borderRadius: K.radius.md }]}>
          <Tint color={K.color.primary} opacity={L.tint + 0.04} radius={K.radius.md} />
          <Ionicons name={iconName(props.icon, 'sparkles-outline')} size={20} color={K.color.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          {props.tag ? <Text style={styles.resultTag} numberOfLines={1}>{upperIn(props.tag, lang)}</Text> : null}
          <Text style={styles.resultTitle} numberOfLines={2}>{props.title}</Text>
        </View>
        {props.example ? <ExampleTag /> : null}
      </View>
      <View style={{ marginTop: K.space.sm }}>
        <Markdown text={props.body} labels={labels} />
      </View>
      {tags.length ? (
        <View style={styles.facts}>
          {tags.map((t, i) => (
            <View key={`${t}-${i}`} style={[styles.fact, { borderRadius: K.radius.full }, i > 0 && { backgroundColor: K.color.sunken }]}>
              {i === 0 ? <Tint color={K.color.primary} opacity={L.tint} radius={K.radius.full} /> : null}
              {i === 0 ? <Ionicons name="checkmark-circle" size={14} color={K.color.primary} /> : null}
              <Text style={[styles.factText, { color: i === 0 ? K.color.text : K.color.textSecondary }]} numberOfLines={1}>{t}</Text>
            </View>
          ))}
        </View>
      ) : null}
      {props.onPress && props.cta ? (
        <View style={[styles.resultFoot, { borderTopColor: L.strongOutline ? K.color.outline : K.color.divider, borderTopWidth: L.strongOutline ? 1 : StyleSheet.hairlineWidth }]}>
          <Text style={styles.resultCta} numberOfLines={1}>{props.cta}</Text>
          <Ionicons name="arrow-forward" size={16} color={K.color.primary} />
        </View>
      ) : null}
    </Surface>
  );
  if (!props.onPress) return inner;
  return <Press onPress={props.onPress} label={props.title} feedback="select" scale={false}>{inner}</Press>;
}

export interface ExampleCardsProps {
  onAsked: () => void;
  /** Section heading; '' for none. Default "What you can get". */
  title?: string;
  /** Default: starter.exampleCards. */
  cards?: ExampleCard[];
  /** Keep showing them after the first real chat (a results page); no "Clear examples" link then. Default false. */
  always?: boolean;
  style?: StyleProp<ViewStyle>;
}

/** Sample results labelled as examples, until the person has a real chat or clears them (or always, on a results page). */
export function ExampleCards(props: ExampleCardsProps) {
  const { s } = useKitStrings();
  const { starter, visible, clear } = useExamples();
  const cards = props.cards || starter.exampleCards;
  if ((!visible && !props.always) || !cards.length) return null;
  const title = props.title ?? s.examples.cardsTitle;
  return (
    <View style={props.style}>
      {title || !props.always ? <SectionHead title={title} right={props.always ? undefined : <ClearLink onPress={clear} />} /> : null}
      <View style={{ gap: K.space.md }}>
        {cards.map((c, i) => (
          <FadeIn key={`${c.title}-${i}`} delay={80 + i * 60}>
            <ResultCard title={c.title} body={c.body} tag={c.tag} tags={c.tags} icon={c.icon} example cta={s.examples.open}
              onPress={() => { askAssistant(c.ask || c.title); props.onAsked(); }} />
          </FadeIn>
        ))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------ example chat

export interface ExampleChatProps {
  /** A tap on an example question: ask it for real. */
  onTry?: (question: string) => void;
  /** Show the "Clear examples" link. Default true. */
  clearable?: boolean;
  /** Show only the first n turns (the empty chat shows one question and its answer). Default all. */
  turns?: number;
  style?: StyleProp<ViewStyle>;
}

/** A short sample exchange (starter.exampleChat) labelled as an example. Nothing here is saved. */
export function ExampleChat(props: ExampleChatProps) {
  const { s } = useKitStrings();
  const { starter, visible, clear } = useExamples();
  if (!visible || !starter.exampleChat.length) return null;
  const labels = { copy: s.common.copyCode, copied: s.common.copied };
  const name = cfg.assistantName || 'AI';
  const turns = props.turns && props.turns >= 2 ? starter.exampleChat.slice(0, props.turns - (props.turns % 2)) : starter.exampleChat;
  return (
    <View style={[{ alignSelf: 'stretch' }, props.style]}>
      <SectionHead
        title={s.examples.chatTitle}
        right={<View style={styles.rowGap}><ExampleTag />{props.clearable !== false ? <ClearLink onPress={clear} /> : null}</View>}
      />
      <View style={{ gap: K.space.sm }}>
        {turns.map((t, i) => (t.role === 'user' ? (
          <Press key={i} onPress={props.onTry ? () => props.onTry?.(t.text) : undefined} disabled={!props.onTry} label={t.text} feedback="select" outerStyle={{ alignSelf: 'flex-end', maxWidth: '86%' }}
            style={[styles.exUser, { borderRadius: K.radius.xl }]}>
            <Tint color={K.color.primary} opacity={L.accent === 'strong' ? 0.28 : 0.16} radius={K.radius.xl} />
            <Text style={styles.exUserText}>{t.text}</Text>
          </Press>
        ) : (
          <View key={i} style={styles.exAnswer}>
            <Avatar initials={avatarText(name, cfg.avatar)} icon={cfg.avatar?.icon} size={26} />
            <View style={{ flex: 1 }}><Markdown text={t.text} labels={labels} /></View>
          </View>
        )))}
      </View>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------ recent chats

export interface RecentChatsProps {
  onOpen: (conversationId: string) => void;
  /** "See all": open your history page. */
  onSeeAll?: () => void;
  limit?: number;
  /** Section heading; '' for none. Default "Recent chats". */
  title?: string;
  style?: StyleProp<ViewStyle>;
}

/** The latest real conversations; draws nothing until there is one. */
export function RecentChats(props: RecentChatsProps) {
  const { s, lang } = useKitStrings();
  const list = useRecentChats(props.limit || 3);
  if (!list || !list.length) return null;
  const title = props.title ?? s.home.recent;
  return (
    <View style={props.style}>
      <SectionHead
        title={title}
        right={props.onSeeAll ? (
          <Press onPress={props.onSeeAll} label={s.home.seeAll} feedback="select" style={styles.link}>
            <Text style={styles.linkText}>{s.home.seeAll}</Text>
          </Press>
        ) : undefined}
      />
      <Surface padded={false}>
        {list.map((c, i) => (
          <Press key={c.id} onPress={() => props.onOpen(c.id)} label={c.title || s.history.untitled} feedback="select" scale={false}
            style={[styles.recent, i > 0 && { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: K.color.divider }]}>
            <Ionicons name="chatbubble-ellipses-outline" size={18} color={K.color.primary} />
            <View style={{ flex: 1 }}>
              <Text style={styles.recentTitle} numberOfLines={1}>{c.title || s.history.untitled}</Text>
              {c.preview ? <Text style={styles.recentPreview} numberOfLines={1}>{c.preview}</Text> : null}
            </View>
            <Text style={styles.recentDate}>{dayLabel(c.updatedAt, Date.now(), lang)}</Text>
          </Press>
        ))}
      </Surface>
    </View>
  );
}

// ------------------------------------------------------------------------------------------------ usage pill

/** "12 of 20 free today" when config.ts sets messagesPerDay; nothing otherwise. */
export function UsagePill({ onPress, style }: { onPress?: () => void; style?: StyleProp<ViewStyle> }) {
  const { s } = useKitStrings();
  const u = useUsage();
  if (!u.show) return null;
  const text = u.out ? s.home.usageOut : fill(s.home.usageLeft, { n: u.left, limit: u.limit });
  const icon: IconName = u.out ? 'lock-closed-outline' : 'flash-outline';
  return (
    <Press onPress={onPress} disabled={!onPress} label={text} feedback="select" outerStyle={[{ alignSelf: 'flex-start' }, style]}
      style={[styles.pill, { borderRadius: K.radius.full, borderWidth: L.border, borderColor: u.out ? K.color.warning : K.color.outline }]}>
      <Tint color={u.out ? K.color.warning : K.color.primary} opacity={L.tint} radius={K.radius.full} />
      <Ionicons name={icon} size={14} color={u.out ? K.color.warning : K.color.primary} />
      <Text style={styles.pillText}>{text}</Text>
    </Press>
  );
}

export default AskCard;

const styles = StyleSheet.create({
  tag: { borderWidth: 1, borderRadius: 9999, paddingHorizontal: 8, height: 22, justifyContent: 'center' },
  tagText: { fontSize: K.font.xs, fontWeight: K.weight.semibold, letterSpacing: 0.3 },
  sectionHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: K.space.sm, marginBottom: K.space.sm },
  sectionTitle: { flexShrink: 1, fontSize: K.font.xl, fontWeight: K.weight[L.headingWeight], color: K.color.text, letterSpacing: L.letterSpacing, fontFamily: K.heading },
  rowGap: { flexDirection: 'row', alignItems: 'center', gap: K.space.xs },
  link: { minHeight: 36, justifyContent: 'center', paddingHorizontal: 6 },
  linkText: { fontSize: K.font.sm, color: K.color.primary, fontWeight: K.weight.semibold },
  badge: { flexDirection: 'row', alignItems: 'center', gap: 8, alignSelf: 'flex-start', maxWidth: '100%', marginBottom: K.space.md },
  badgeText: { flexShrink: 1, fontSize: K.font.md, fontWeight: K.weight.bold },
  heroTitle: { fontSize: Math.round(K.font.display * L.headingScale), lineHeight: Math.round(K.font.display * L.headingScale * 1.15), fontWeight: K.weight[L.headingWeight], letterSpacing: L.letterSpacing, fontFamily: K.heading },
  heroSub: { marginTop: K.space.sm, fontSize: K.font.lg, lineHeight: 22 },
  photoBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 10, minHeight: 54, paddingHorizontal: K.space.lg, paddingVertical: K.space.sm },
  photoText: { fontSize: K.font.md, lineHeight: 20, fontWeight: K.weight.bold, flexShrink: 1, textAlign: 'center' },
  field: { flexDirection: 'row', alignItems: 'flex-end', backgroundColor: K.color.background, padding: 4, minHeight: 56 },
  fieldInput: { flex: 1, minWidth: 0, fontSize: K.font.lg, lineHeight: 22, color: K.color.text, maxHeight: 120, paddingHorizontal: 10, paddingVertical: 12 },
  fieldSend: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', margin: 2 },
  problem: { marginTop: K.space.sm, fontSize: K.font.sm, color: K.color.textSecondary },
  tiles: { flexDirection: 'row', flexWrap: 'wrap', marginHorizontal: -K.space.xs },
  tileWrap: { width: '50%', padding: K.space.xs },
  tile: { minHeight: 104, gap: K.space.sm },
  tileText: { flexShrink: 1, fontSize: K.font.md, fontWeight: K.weight.semibold, color: K.color.text, lineHeight: 19 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: K.space.sm },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 40, paddingHorizontal: 14, maxWidth: '100%' },
  chipText: { fontSize: K.font.md, fontWeight: K.weight.medium, color: K.color.text, flexShrink: 1 },
  iconDisc: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  resultTop: { flexDirection: 'row', alignItems: 'center', gap: K.space.sm },
  resultTag: { fontSize: K.font.xs, fontWeight: K.weight.bold, color: K.color.primary, letterSpacing: 0.6 },
  resultTitle: { fontSize: K.font.xl, lineHeight: 23, fontWeight: K.weight[L.headingWeight], color: K.color.text, fontFamily: K.heading, letterSpacing: L.letterSpacing / 2 },
  facts: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: K.space.sm },
  fact: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 26, paddingHorizontal: 10, overflow: 'hidden', maxWidth: '100%' },
  factText: { flexShrink: 1, fontSize: K.font.sm, fontWeight: K.weight.semibold },
  resultFoot: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: K.space.sm, marginTop: K.space.md, paddingTop: K.space.sm },
  resultCta: { flexShrink: 1, fontSize: K.font.md, fontWeight: K.weight.semibold, color: K.color.primary },
  exUser: { paddingHorizontal: 14, paddingVertical: 10, backgroundColor: K.color.surface },
  exUserText: { fontSize: K.font.md, lineHeight: 21, color: K.color.text },
  exAnswer: { flexDirection: 'row', alignItems: 'flex-start', gap: K.space.sm },
  recent: { flexDirection: 'row', alignItems: 'center', gap: K.space.sm, paddingHorizontal: K.space.md, minHeight: 60, paddingVertical: 10 },
  recentTitle: { fontSize: K.font.md, fontWeight: K.weight.semibold, color: K.color.text },
  recentPreview: { marginTop: 2, fontSize: K.font.sm, color: K.color.textSecondary },
  recentDate: { fontSize: K.font.xs, color: K.color.muted },
  pill: { flexDirection: 'row', alignItems: 'center', gap: 6, minHeight: 32, paddingHorizontal: 12 },
  pillText: { fontSize: K.font.sm, fontWeight: K.weight.semibold, color: K.color.text },
});
