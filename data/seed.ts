// Curated option lists and empty first-launch data (no pre-made trips).
import { Theme } from '../theme/AppTheme';
import type { AppData, Prefs } from './types';

export const TRIP_TYPES = ['City', 'Beach', 'Adventure', 'Road trip', 'Family', 'Business', 'Other'];

export const TRIP_GRADIENTS: [string, string][] = [
  ['#3585FF', '#875BFF'],
  ['#875BFF', '#39D5FF'],
  ['#39D5FF', '#3585FF'],
  ['#FF4FD8', '#875BFF'],
  ['#B8FF3D', '#39D5FF'],
  ['#FFB23D', '#FF4FD8'],
  ['#22C55E', '#39D5FF'],
  ['#A78BFA', '#22D3EE'],
];

export const ACTIVITY_CATEGORIES = ['Sightseeing', 'Food', 'Transport', 'Stay', 'Activity', 'Shopping', 'Other'];

export const ACTIVITY_ICONS: Record<string, string> = {
  Sightseeing: 'camera-outline',
  Food: 'restaurant-outline',
  Transport: 'train-outline',
  Stay: 'bed-outline',
  Activity: 'walk-outline',
  Shopping: 'bag-handle-outline',
  Other: 'ellipse-outline',
};

export const EXPENSE_CATEGORIES = ['Flights', 'Stay', 'Food', 'Transport', 'Activities', 'Shopping', 'Other'];

export const EXPENSE_COLORS: Record<string, string> = {
  Flights: Theme.colors.primary,
  Stay: Theme.colors.secondary,
  Food: Theme.colors.accent,
  Transport: Theme.colors.success,
  Activities: Theme.colors.warning,
  Shopping: '#F472B6',
  Other: Theme.colors.textMuted,
};

export const PACKING_CATEGORIES = ['Documents', 'Clothing', 'Toiletries', 'Electronics', 'Health', 'Gear', 'Other'];

export const STARTER_PACKING: { name: string; category: string }[] = [
  { name: 'Passport or ID', category: 'Documents' },
  { name: 'Boarding pass and bookings', category: 'Documents' },
  { name: 'Travel insurance details', category: 'Documents' },
  { name: 'T-shirts and tops', category: 'Clothing' },
  { name: 'Underwear and socks', category: 'Clothing' },
  { name: 'Light jacket', category: 'Clothing' },
  { name: 'Comfortable walking shoes', category: 'Clothing' },
  { name: 'Toothbrush and toothpaste', category: 'Toiletries' },
  { name: 'Deodorant', category: 'Toiletries' },
  { name: 'Sunscreen', category: 'Toiletries' },
  { name: 'Phone charger', category: 'Electronics' },
  { name: 'Power bank', category: 'Electronics' },
  { name: 'Plug adapter', category: 'Electronics' },
  { name: 'Pain relievers', category: 'Health' },
  { name: 'Plasters and first-aid kit', category: 'Health' },
  { name: 'Reusable water bottle', category: 'Gear' },
  { name: 'Day bag', category: 'Gear' },
];

export const TRAVEL_PREFERENCES = [
  'Foodie', 'Museums', 'Nature', 'Nightlife', 'Budget-friendly', 'Luxury', 'Family', 'Solo',
  'Adventure', 'Relaxation', 'Photography', 'Shopping',
];

export const TIME_ZONES = [
  'UTC', 'Europe/London', 'Europe/Paris', 'Europe/Berlin', 'Europe/Istanbul',
  'America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Sao_Paulo',
  'Asia/Dubai', 'Asia/Kolkata', 'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney',
];

export function guessTimeZone(): string {
  try {
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
    if (tz) return tz;
  } catch {
    /* fall through */
  }
  return 'UTC';
}

export function defaultPrefs(): Prefs {
  return {
    displayName: 'Traveler',
    theme: 'dark',
    language: 'en',
    currency: 'USD',
    timeZone: guessTimeZone(),
    preferences: [],
    notifications: { invitations: true, tripUpdates: true, itinerary: true, group: true, reminders: true },
    dailyReminder: false,
  };
}

export function emptyData(): AppData {
  return {
    trips: [],
    activities: [],
    expenses: [],
    packing: [],
    members: [],
    notifications: [],
    activityLog: [],
    savedDestinations: [],
    prefs: defaultPrefs(),
  };
}

