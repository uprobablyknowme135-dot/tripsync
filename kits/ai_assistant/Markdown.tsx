// AI assistant kit: draws an answer's Markdown (parsed by ./mdparse) with the app's theme.
import React, { useMemo, useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import * as Clipboard from 'expo-clipboard';
import { Ionicons } from '@expo/vector-icons';
import { K, haptic } from './theme';
import { Press } from './ui';
import { parseMarkdown, type Block, type Inline, type ListItem } from './mdparse';

function InlineText({ c }: { c: Inline[] }) {
  return (
    <>
      {c.map((x, i) => {
        switch (x.t) {
          case 'text': return <Text key={i}>{x.v}</Text>;
          case 'bold': return <Text key={i} style={{ fontWeight: K.weight.bold }}><InlineText c={x.c} /></Text>;
          case 'italic': return <Text key={i} style={{ fontStyle: 'italic' }}><InlineText c={x.c} /></Text>;
          case 'strike': return <Text key={i} style={{ textDecorationLine: 'line-through' }}><InlineText c={x.c} /></Text>;
          case 'code': return <Text key={i} style={styles.inlineCode}>{` ${x.v} `}</Text>;
          case 'link':
            return (
              <Text key={i} style={styles.link} accessibilityRole="link" onPress={() => Linking.openURL(x.href).catch(() => undefined)}>
                <InlineText c={x.c} />
              </Text>
            );
          default: return null;
        }
      })}
    </>
  );
}

function CodeBlock({ code, lang, copyLabel, copiedLabel }: { code: string; lang: string; copyLabel: string; copiedLabel: string }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await Clipboard.setStringAsync(code);
      haptic.success();
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch { /* no clipboard */ }
  };
  return (
    <View style={[styles.code, { borderRadius: K.radius.md }]}>
      <View style={styles.codeHead}>
        <Text style={styles.codeLang}>{lang || 'code'}</Text>
        <Press onPress={copy} label={copyLabel} feedback="none" style={styles.codeCopy}>
          <Ionicons name={copied ? 'checkmark' : 'copy-outline'} size={14} color={K.color.textSecondary} />
          <Text style={styles.codeCopyText}>{copied ? copiedLabel : copyLabel}</Text>
        </Press>
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ padding: 12 }}>
        <Text style={styles.codeText} selectable>{code}</Text>
      </ScrollView>
    </View>
  );
}

function Items({ items, ordered, start, depth }: { items: ListItem[]; ordered: boolean; start: number; depth: number }) {
  return (
    <View style={{ gap: 6, marginLeft: depth ? 18 : 0 }}>
      {items.map((it, i) => (
        <View key={i}>
          <View style={styles.li}>
            {it.checked !== undefined ? (
              <Ionicons name={it.checked ? 'checkbox' : 'square-outline'} size={17} color={it.checked ? K.color.primary : K.color.textSecondary} style={{ marginTop: 4, width: 22 }} />
            ) : ordered ? (
              <Text style={[styles.body, styles.marker, K.tabular]}>{`${start + i}.`}</Text>
            ) : (
              <View style={[styles.bullet, depth ? styles.bulletSub : null]} />
            )}
            <Text style={[styles.body, { flex: 1 }]}><InlineText c={it.c} /></Text>
          </View>
          {it.sub.length ? <View style={{ marginTop: 6 }}><Items items={it.sub} ordered={false} start={1} depth={depth + 1} /></View> : null}
        </View>
      ))}
    </View>
  );
}

function BlockView({ b, labels }: { b: Block; labels: { copy: string; copied: string } }) {
  switch (b.t) {
    case 'heading':
      return <Text style={[styles.heading, b.level === 1 ? styles.h1 : b.level === 2 ? styles.h2 : styles.h3]} accessibilityRole="header"><InlineText c={b.c} /></Text>;
    case 'paragraph':
      return <Text style={styles.body}><InlineText c={b.c} /></Text>;
    case 'list':
      return <Items items={b.items} ordered={b.ordered} start={b.start} depth={0} />;
    case 'code':
      return <CodeBlock code={b.v} lang={b.lang} copyLabel={labels.copy} copiedLabel={labels.copied} />;
    case 'quote':
      return (
        <View style={styles.quote}>
          <Text style={[styles.body, { color: K.color.textSecondary }]}><InlineText c={b.c} /></Text>
        </View>
      );
    case 'rule':
      return <View style={styles.rule} />;
    case 'table':
      return (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          <View style={[styles.table, { borderRadius: K.radius.md }]}>
            {[b.head, ...b.rows].map((row, r) => (
              <View key={r} style={[styles.tr, r === 0 && styles.thRow]}>
                {row.map((cell, c) => (
                  <Text key={c} style={[styles.td, r === 0 && { fontWeight: K.weight.semibold }]}><InlineText c={cell} /></Text>
                ))}
              </View>
            ))}
          </View>
        </ScrollView>
      );
    default:
      return null;
  }
}

/** Markdown answer text. `labels` are the translated "Copy code" / "Copied" texts. */
export function Markdown({ text, labels }: { text: string; labels: { copy: string; copied: string } }) {
  const blocks = useMemo(() => parseMarkdown(text), [text]);
  return (
    <View style={{ gap: 10 }}>
      {blocks.map((b, i) => <BlockView key={i} b={b} labels={labels} />)}
    </View>
  );
}

export default Markdown;

const styles = StyleSheet.create({
  body: { ...K.body, color: K.color.text },
  heading: { color: K.color.text, fontWeight: K.weight.bold, fontFamily: K.heading, marginTop: 4 },
  h1: { fontSize: 22, lineHeight: 29 },
  h2: { fontSize: 19, lineHeight: 26 },
  h3: { fontSize: 17, lineHeight: 24 },
  link: { color: K.color.primary, textDecorationLine: 'underline' },
  inlineCode: { fontFamily: K.mono, fontSize: 14.5, color: K.color.text, backgroundColor: K.color.sunken },
  code: { backgroundColor: K.color.sunken, overflow: 'hidden', borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border },
  codeHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: 12, paddingRight: 4, paddingTop: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: K.color.divider },
  codeLang: { fontSize: K.font.xs, color: K.color.muted, fontWeight: K.weight.semibold, letterSpacing: 0.4 },
  codeCopy: { flexDirection: 'row', alignItems: 'center', gap: 4, minHeight: 32, paddingHorizontal: 8 },
  codeCopyText: { fontSize: K.font.xs, color: K.color.textSecondary, fontWeight: K.weight.medium },
  codeText: { fontFamily: K.mono, fontSize: 13.5, lineHeight: 20, color: K.color.text },
  li: { flexDirection: 'row', alignItems: 'flex-start' },
  marker: { width: 26, color: K.color.textSecondary },
  bullet: { width: 6, height: 6, borderRadius: 3, backgroundColor: K.color.text, marginTop: 10, marginLeft: 6, marginRight: 12 },
  bulletSub: { width: 5, height: 5, backgroundColor: K.color.textSecondary },
  quote: { borderLeftWidth: 3, borderLeftColor: K.color.primary, paddingLeft: 12 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: K.color.divider, marginVertical: 4 },
  table: { borderWidth: StyleSheet.hairlineWidth, borderColor: K.color.border, overflow: 'hidden' },
  tr: { flexDirection: 'row', borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: K.color.divider },
  thRow: { backgroundColor: K.color.sunken },
  td: { minWidth: 96, maxWidth: 220, paddingHorizontal: 10, paddingVertical: 8, fontSize: K.font.md, lineHeight: 20, color: K.color.text },
});

