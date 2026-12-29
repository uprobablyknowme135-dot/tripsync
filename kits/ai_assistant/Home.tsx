// AI assistant kit: a ready home made of the blocks (blocks.tsx). Photo-first when photos are on and the starter has a
// photo label, chat-first otherwise. Apps may use it as is, but a home composed for the request is better.
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { K } from './theme';
import { AskCard, ExampleCards, ExampleChat, QuickActions, RecentChats, UsagePill } from './blocks';
import { askAssistant, useStarter } from './hooks';

export interface AssistantHomeProps {
  /** Open the chat page; with an id, that conversation (navigation.navigate('Chat', { id })). */
  onOpenChat: (conversationId?: string) => void;
  /** Open your history page (a "See all" link on the recent chats). */
  onSeeAll?: () => void;
  /** Open the app's paywall from the usage pill. */
  onUsage?: () => void;
  /** Adds the top safe-area inset (turn off when the navigator shows a header). Default true. */
  safeTop?: boolean;
}

export function AssistantHome(props: AssistantHomeProps) {
  const insets = useSafeAreaInsets();
  const starter = useStarter();
  const open = () => props.onOpenChat();
  const hasCards = starter.exampleCards.length > 0;
  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={[styles.content, { paddingTop: (props.safeTop === false ? 0 : insets.top) + K.space.md }]}
      keyboardShouldPersistTaps="handled"
    >
      <UsagePill onPress={props.onUsage} />
      <AskCard onAsked={open} />
      <QuickActions onAsked={open} />
      <RecentChats onOpen={(id) => props.onOpenChat(id)} onSeeAll={props.onSeeAll} />
      {hasCards ? <ExampleCards onAsked={open} /> : <ExampleChat onTry={(q) => { askAssistant(q); open(); }} />}
      <View style={{ height: K.space.lg }} />
    </ScrollView>
  );
}

export default AssistantHome;

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: K.color.background },
  content: { paddingHorizontal: K.space.md, gap: K.space.lg },
});
