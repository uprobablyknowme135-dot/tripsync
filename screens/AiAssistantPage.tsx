// AI Assistant tab: Sync home (ask card, quick actions, recent chats, examples) and the chat screen.
// The kit's colors come from the dark palette, so this tab always sits on the dark navy background.
import React, { useEffect, useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Theme } from '../theme/AppTheme';
import { AssistantChat, AskCard, ExampleCards, QuickActions, RecentChats } from '../kits/ai_assistant';
import { useUI, FF } from '../components/ui';

const LOGO_URL = 'https://snappai.co/api/v3/apps/1798476729918-2lykhh/icon?size=512';
const DARK = Theme.colors;

export default function AiAssistantPage({ navigation, route }: any) {
  const { pad } = useUI();
  const insets = useSafeAreaInsets();
  const [chat, setChat] = useState<{ open: boolean; id?: string; key: number }>({ open: false, key: 0 });

  const openChat = route.params?.openChat;
  const nonce = route.params?.nonce;
  useEffect(() => {
    if (openChat) {
      setChat((p) => ({ open: true, id: undefined, key: p.key + 1 }));
      navigation.setParams({ openChat: undefined, nonce: undefined });
    }
  }, [openChat, nonce]);

  const openNew = () => setChat((p) => ({ open: true, id: undefined, key: p.key + 1 }));
  const openExisting = (id: string) => setChat((p) => ({ open: true, id, key: p.key + 1 }));
  const closeChat = () => setChat((p) => ({ open: false, id: undefined, key: p.key + 1 }));

  if (chat.open) {
    return (
      <AssistantChat
        key={`chat-${chat.key}`}
        insideTabs
        conversationId={chat.id}
        onBack={closeChat}
      />
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: DARK.background }}>
      <View pointerEvents="none" style={{ position: 'absolute', top: -70, right: -70, width: 230, height: 230, borderRadius: 115, backgroundColor: DARK.secondary, opacity: 0.16 }} />
      <View pointerEvents="none" style={{ position: 'absolute', top: 120, left: -90, width: 200, height: 200, borderRadius: 100, backgroundColor: DARK.accent, opacity: 0.08 }} />
      <ScrollView
        style={{ flex: 1 }}
        contentContainerStyle={{ alignItems: 'center', paddingHorizontal: pad, paddingTop: insets.top + 14, paddingBottom: insets.bottom + 100 }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: '100%', maxWidth: 1120, gap: 22 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 4 }}>
            <Image source={{ uri: LOGO_URL }} contentFit="cover" style={{ width: 42, height: 42, borderRadius: 12 }} />
            <View style={{ flex: 1, minWidth: 0 }}>
              <Text style={{ fontFamily: FF.heading, fontSize: 26, lineHeight: 32, letterSpacing: -0.3, color: DARK.text }} accessibilityRole="header">AI Assistant</Text>
              <Text style={{ fontFamily: FF.body, fontSize: 13, lineHeight: 18, color: DARK.textSecondary }}>Sync plans trips, budgets and packing lists with you.</Text>
            </View>
          </View>

          <AskCard onAsked={openNew} photoFirst={false} />

          <QuickActions onAsked={openNew} layout="tiles" />

          <RecentChats onOpen={openExisting} />

          <ExampleCards onAsked={openNew} />

          <Text style={{ fontFamily: FF.body, fontSize: 12, lineHeight: 17, color: DARK.textMuted, textAlign: 'center', paddingHorizontal: 8 }}>
            Sync gives travel suggestions and estimates, not live prices, schedules or availability. Double-check bookings before you pay.
          </Text>
        </View>
      </ScrollView>
    </View>
  );
}
