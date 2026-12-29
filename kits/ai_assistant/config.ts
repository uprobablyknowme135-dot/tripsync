// AI assistant kit settings: the ONLY kit file the app edits. Fill it from the user's request (see
// .snapp/docs/kit-ai-assistant.md). Everything else in kits/ai_assistant is maintained by Snapp.
import type { AssistantConfig } from './types';

export const AI_CONFIG: AssistantConfig = {
  assistantName: 'Sync',
  tagline: 'Your AI travel copilot',
  language: 'en',

  instructions:
    "You are Sync, the AI travel planner inside TripSync. You help travellers plan trips, choose destinations, build day-by-day itineraries, estimate budgets, create packing lists and answer travel questions. Be warm, clear and practical. Use short Markdown headings and lists so every plan is easy to scan, and include rough costs in the currency the person mentions. Ask one short clarifying question only when a request is too vague to plan. Never invent live prices, schedules, opening hours, visa rules or availability: present figures as estimates and remind people to confirm time-sensitive details with official sources. When you suggest a destination, explain why it fits the person's interests and mention the best neighbourhoods to stay in.",
  declineTopics: [],
  answerLanguage: 'user',
  suggestions: [
    'Plan a 5-day trip to Tokyo',
    'Suggest a budget for Bali',
    'Build a packing list for hiking',
    'Where should I go in October?',
    'Weekend ideas near Lisbon',
  ],
  greeting: "Hi, I'm Sync. Tell me where you want to go and I'll shape the plan.",
  avatar: { initials: 'S', icon: 'airplane-outline' },

  starter: {
    welcome: 'Tell me your dates, budget and travel style, and I will build the trip with you.',
    placeholder: 'e.g. 5 days in Tokyo in April, two people, mid-range budget',
    photoLabel: 'Send a photo',
    quickActions: [
      {
        label: 'Plan a 5-day trip to Tokyo',
        ask: 'Plan a 5-day trip to Tokyo for two people on a mid-range budget. Include a day-by-day itinerary with rough costs.',
        icon: 'airplane-outline',
      },
      {
        label: 'Suggest a budget for Bali',
        ask: 'Suggest a realistic budget for a 7-day trip to Bali for two people, broken down by category.',
        icon: 'wallet-outline',
      },
      {
        label: 'Build a packing list for hiking',
        ask: 'Build me a categorized packing list for a 4-day hiking trip in the mountains, carry-on only.',
        icon: 'backpack-outline',
      },
      {
        label: 'Find my next destination',
        ask: 'Suggest three destinations for a 5-day trip in October for someone who loves food, museums and walkable cities.',
        icon: 'compass-outline',
      },
    ],
    exampleChat: [
      { role: 'user', text: 'Plan a 3-day trip to Lisbon for two people.' },
      {
        role: 'assistant',
        text: "**Day 1: Alfama and the riverfront**\n- Morning: wander Alfama's lanes and climb to Miradouro de Santa Luzia.\n- Lunch: petiscos near Praça do Comércio.\n- Evening: sunset at Miradouro da Senhora do Monte.\n\n**Day 2: Belém and the market**\n- Morning: Jerónimos Monastery and Belém Tower.\n- Afternoon: tram back to Cais do Sodré.\n- Dinner: Time Out Market.\n\n**Day 3: Sintra day trip**\n- Train from Rossio, visit Pena Palace, return for dinner in Bairro Alto.\n\n*Rough cost for two: EUR 650 to 900 excluding flights.*",
      },
      { role: 'user', text: 'What should we pack for April?' },
      {
        role: 'assistant',
        text: '**Packing list for Lisbon in April**\n- **Clothing:** light layers, a rain jacket, comfortable shoes for cobblestones\n- **Documents:** passport, travel insurance, offline maps\n- **Electronics:** phone charger, power bank, EU plug adapter\n- **Health:** sunscreen, small first-aid kit\n\nApril is mild and showery, so a compact umbrella helps.',
      },
    ],
    exampleCards: [
      {
        title: '5-day Tokyo itinerary',
        body: 'Day 1 Shinjuku, Day 2 Asakusa, Day 3 Shibuya, Day 4 day trip to Kamakura, Day 5 shopping in Ginza.',
        tag: 'Itinerary',
        tags: ['5 days', '2 travellers', 'Est. $2,400'],
        icon: 'map-outline',
        ask: 'Plan a 5-day trip to Tokyo for two people on a mid-range budget. Include a day-by-day itinerary with rough costs.',
      },
      {
        title: 'Bali budget estimate',
        body: 'A 7-day mid-range budget for two: about $1,900 covering stays, food, local transport and a few activities.',
        tag: 'Budget',
        tags: ['7 days', 'Est. $1,900', 'Mid-range'],
        icon: 'wallet-outline',
        ask: 'Suggest a realistic budget for a 7-day trip to Bali for two people, broken down by category.',
      },
      {
        title: 'Hiking packing list',
        body: 'Layered clothing, broken-in boots, rain shell, 2L of water, snacks, first-aid kit and offline maps.',
        tag: 'Packing list',
        tags: ['18 items', 'Fits a carry-on', '6 categories'],
        icon: 'backpack-outline',
        ask: 'Build me a categorized packing list for a 4-day hiking trip in the mountains, carry-on only.',
      },
    ],
  },

  provider: 'auto',
  keyName: null,
  model: null,
  maxAnswerTokens: 900,
  temperature: 0.7,

  features: {
    imageInput: false,
    readAloud: false,
    history: true,
    reveal: true,
  },

  messagesPerDay: 0,
  reportEmail: null,
  ui: {
    style: 'cards',
    personality: 'calm',
    accent: 'soft',
    headingFontFamily: 'snapp-Outfit-700',
    radius: 22,
  },
};
