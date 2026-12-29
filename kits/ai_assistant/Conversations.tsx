// AI assistant kit: the history of conversations (search, open, rename, delete, delete all). Used inside the chat's
// history sheet, or as its own screen: <AssistantHistory onOpen={(id) => navigation.navigate('Chat', { id })} />.
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, FlatList, Platform, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { K, haptic } from './theme';
import { Button, FadeIn, IconButton, Press, Sheet } from './ui';
import { dayLabel, useKitStrings } from './format';
import { dataMode, deleteAllConversations, deleteConversation, loadConversations, renameConversation, subscribe } from './store';
import type { Conversation } from './types';

export interface AssistantHistoryProps {
  /** Open a conversation. */
  onOpen: (id: string) => void;
  /** Start a new conversation. */
  onNew?: () => void;
  /** The conversation open right now (highlighted). */
  activeId?: string;
  /** Draws its own title and safe area (as a screen). false inside a sheet. Default true. */
  asScreen?: boolean;
  onBack?: () => void;
  insideTabs?: boolean;
}

function confirm(title: string, body: string, ok: string, cancel: string, run: () => void) {
  if (Platform.OS === 'web') {
    // eslint-disable-next-line no-alert
    if (typeof window !== 'undefined' && (window as any).confirm?.(`${title}\n${body}`)) run();
    return;
  }
  Alert.alert(title, body, [{ text: cancel, style: 'cancel' }, { text: ok, style: 'destructive', onPress: run }]);
}

export function AssistantHistory(props: AssistantHistoryProps) {
  const { s, lang } = useKitStrings();
  const insets = useSafeAreaInsets();
  const asScreen = props.asScreen !== false;
  const [list, setList] = useState<Conversation[] | null>(null);
  const [query, setQuery] = useState('');
  const [renaming, setRenaming] = useState<Conversation | null>(null);
  const [name, setName] = useState('');

  const refresh = useCallback(async () => {
    try { setList(await loadConversations()); } catch { setList([]); }
  }, []);
  useEffect(() => {
    refresh();
    return subscribe(refresh);
  }, [refresh]);

  const shown = useMemo(() => {
    const q = query.trim().toLowerCase();
    const items = (list || []).filter((c) => c.title || c.preview);
    return q ? items.filter((c) => `${c.title} ${c.preview}`.toLowerCase().includes(q)) : items;
  }, [list, query]);

  const remove = (c: Conversation) => confirm(s.history.deleteTitle, s.history.deleteBody, s.common.delete, s.common.cancel, () => {
    haptic.warning();
    deleteConversation(c.id);
  });
  const removeAll = () => confirm(s.history.deleteAll, s.history.deleteAllBody, s.common.delete, s.common.cancel, () => {
    haptic.warning();
    deleteAllConversations();
  });

  const header = (
    <View style={{ gap: K.space.md, paddingBottom: K.space.sm }}>
      {asScreen ? (
        <View style={styles.titleRow}>
          {props.onBack ? <IconButton icon="chevron-back" label={s.common.close} onPress={props.onBack} /> : null}
          <Text style={styles.title} accessibilityRole="header">{s.history.title}</Text>
          {props.onNew ? <IconButton icon="create-outline" label={s.common.newChat} onPress={props.onNew} /> : null}
        </View>
      ) : null}
      <View style={[styles.search, { borderRadius: K.radius.md }]}>
        <Ionicons name="search" size={17} color={K.color.muted} />
        <TextInput
          value={query}
          onChangeText={setQuery}
          placeholder={s.history.search}
          placeholderTextColor={K.color.muted}
          style={styles.searchInput}
          returnKeyType="search"
          accessibilityLabel={s.history.search}
        />
        {query ? <IconButton icon="close-circle" size={32} color={K.color.muted} label={s.common.close} onPress={() => setQuery('')} /> : null}
      </View>
      <Text style={styles.where}>{dataMode() === 'remote' ? s.history.savedAccount : s.history.savedPhone}</Text>
    </View>
  );

  return (
    <View style={[styles.screen, asScreen && { paddingTop: insets.top + K.space.sm }, !asScreen && { flex: 0, maxHeight: 560 }]}>
      <FlatList
        data={shown}
        keyExtractor={(c: Conversation) => c.id}
        ListHeaderComponent={header}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{ paddingHorizontal: asScreen ? K.space.md : 0, paddingBottom: (props.insideTabs || !asScreen ? 0 : insets.bottom) + K.space.lg }}
        ListEmptyComponent={
          list === null ? (
            <ActivityIndicator color={K.color.primary} style={{ marginTop: K.space.xl }} />
          ) : (
            <FadeIn style={styles.empty}>
              <Ionicons name="chatbubbles-outline" size={34} color={K.color.muted} />
              <Text style={styles.emptyTitle}>{query ? s.history.noResults : s.history.emptyTitle}</Text>
              {!query ? <Text style={styles.emptyBody}>{s.history.emptyBody}</Text> : null}
              {!query && props.onNew ? <Button title={s.common.newChat} icon="add" compact onPress={props.onNew} style={{ marginTop: K.space.md }} /> : null}
            </FadeIn>
          )
        }
        ListFooterComponent={shown.length > 1 && !query ? (
          <Press onPress={removeAll} label={s.history.deleteAll} feedback="none" style={styles.deleteAll}>
            <Ionicons name="trash-outline" size={16} color={K.color.danger} />
            <Text style={styles.deleteAllText}>{s.history.deleteAll}</Text>
          </Press>
        ) : null}
        renderItem={({ item, index }: { item: Conversation; index: number }) => (
          <FadeIn delay={Math.min(index, 8) * 30}>
            <Press
              onPress={() => props.onOpen(item.id)}
              onLongPress={() => { setRenaming(item); setName(item.title); }}
              label={item.title || s.history.untitled}
              feedback="select"
              style={[styles.item, { borderRadius: K.radius.md }, item.id === props.activeId && styles.itemActive]}
            >
              <View style={{ flex: 1 }}>
                <View style={styles.itemTop}>
                  <Text style={styles.itemTitle} numberOfLines={1}>{item.title || s.history.untitled}</Text>
                  <Text style={styles.itemDate}>{dayLabel(item.updatedAt, Date.now(), lang)}</Text>
                </View>
                {item.preview ? <Text style={styles.itemPreview} numberOfLines={1}>{item.preview}</Text> : null}
              </View>
              <IconButton icon="create-outline" size={36} color={K.color.muted} label={s.common.rename} onPress={() => { setRenaming(item); setName(item.title); }} />
              <IconButton icon="trash-outline" size={36} color={K.color.muted} label={s.common.delete} onPress={() => remove(item)} />
            </Press>
          </FadeIn>
        )}
      />

      <Sheet visible={!!renaming} onClose={() => setRenaming(null)} title={s.history.renameTitle} closeLabel={s.common.close}>
        <TextInput
          value={name}
          onChangeText={setName}
          autoFocus
          maxLength={80}
          style={[styles.renameInput, { borderRadius: K.radius.md }]}
          placeholderTextColor={K.color.muted}
          placeholder={s.history.untitled}
          returnKeyType="done"
          onSubmitEditing={() => { if (renaming) renameConversation(renaming.id, name); setRenaming(null); }}
          accessibilityLabel={s.history.renameTitle}
        />
        <View style={{ flexDirection: 'row', gap: K.space.sm, marginTop: K.space.md }}>
          <Button title={s.common.cancel} variant="secondary" onPress={() => setRenaming(null)} style={{ flex: 1 }} />
          <Button title={s.common.save} disabled={!name.trim()} onPress={() => { if (renaming) renameConversation(renaming.id, name); setRenaming(null); }} style={{ flex: 1 }} />
        </View>
      </Sheet>
    </View>
  );
}

export default AssistantHistory;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: K.color.background },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  title: { flex: 1, fontSize: K.font.display, fontWeight: K.weight.bold, color: K.color.text, letterSpacing: -0.4, fontFamily: K.heading },
  search: { flexDirection: 'row', alignItems: 'center', backgroundColor: K.color.sunken, paddingLeft: 12, minHeight: 44, gap: 8 },
  searchInput: { flex: 1, fontSize: K.font.lg, color: K.color.text, paddingVertical: 10 },
  where: { fontSize: K.font.sm, color: K.color.muted },
  item: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, paddingLeft: 12, paddingRight: 2, marginBottom: 4, minHeight: 60 },
  itemActive: { backgroundColor: K.color.sunken },
  itemTop: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  itemTitle: { flex: 1, fontSize: K.font.lg, fontWeight: K.weight.semibold, color: K.color.text },
  itemDate: { fontSize: K.font.xs, color: K.color.muted },
  itemPreview: { marginTop: 2, fontSize: K.font.md, color: K.color.textSecondary },
  empty: { alignItems: 'center', paddingVertical: K.space.xxl, gap: 6 },
  emptyTitle: { fontSize: K.font.xl, fontWeight: K.weight.bold, color: K.color.text, marginTop: K.space.sm },
  emptyBody: { fontSize: K.font.md, color: K.color.textSecondary, textAlign: 'center' },
  deleteAll: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, minHeight: 44, marginTop: K.space.md },
  deleteAllText: { fontSize: K.font.md, color: K.color.danger, fontWeight: K.weight.medium },
  renameInput: { backgroundColor: K.color.sunken, color: K.color.text, fontSize: K.font.lg, paddingHorizontal: 14, minHeight: 48 },
});
