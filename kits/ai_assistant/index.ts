// Snapp AI assistant kit: import everything from here (`import { AssistantChat } from '../kits/ai_assistant'`).
// The app edits only ./config.ts; the other files are maintained by Snapp and tested.
export { AssistantChat } from './ChatScreen';
export type { AssistantChatProps } from './ChatScreen';
export { AssistantHistory } from './Conversations';
export type { AssistantHistoryProps } from './Conversations';
export { AssistantHome } from './Home';
export type { AssistantHomeProps } from './Home';
// Home building blocks: compose the app's own home around what the request is about.
export { AskCard, QuickActions, ExampleCards, ExampleChat, RecentChats, UsagePill, ResultCard, Surface, ExampleTag } from './blocks';
export type { AskCardProps, QuickActionsProps, ExampleCardsProps, ExampleChatProps, RecentChatsProps, ResultCardProps } from './blocks';
export { askAssistant, clearExamples, useExamples, useRecentChats, useStarter, useUsage } from './hooks';
export { pickPhoto } from './photo';
export type { Picked } from './photo';
export { SetupCard, SetupReady } from './SetupCard';
export { Markdown } from './Markdown';
export { Avatar, TypingDots } from './ui';
export { AI_CONFIG } from './config';
export { chat, runPrompt, checkSetup, localStatus, usage, errorMessage, ownerFixMessage, isCreatorPreview } from './ai';
export { loadConversations, loadMessages, deleteConversation, deleteAllConversations, subscribe, databaseConnected } from './store';
export { toPlainText } from './mdparse';
export { useKitStrings } from './format';
export { K as AssistantTheme } from './theme';
export type { AiResult, AiError, AiErrorKind, AssistantConfig, ChatMessage, Conversation, ExampleCard, ProviderId, QuickAction } from './types';
