// Shared data shapes for TripSync. Everything is stored on the device with AsyncStorage.

export type MemberRole = 'Owner' | 'Editor' | 'Viewer';

export interface Trip {
  id: string;
  name: string;
  destination: string;
  departure: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  travellers: number;
  description: string;
  type: string;
  budget: number;
  currency: string;
  notes: string;
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

export interface Activity {
  id: string;
  tripId: string;
  day: number; // 1-based day of the trip
  date: string; // YYYY-MM-DD
  startTime: string; // HH:MM (empty when not set)
  title: string;
  location: string;
  description: string;
  notes: string;
  category: string;
  cost: number;
  order: number;
}

export interface Expense {
  id: string;
  tripId: string;
  title: string;
  category: string;
  amount: number;
  currency: string;
  date: string;
  createdAt: number;
}

export interface PackingItem {
  id: string;
  tripId: string;
  name: string;
  category: string;
  packed: boolean;
}

export interface Member {
  id: string;
  tripId: string;
  name: string;
  email: string;
  role: MemberRole;
  status: 'Active' | 'Invited';
}

export type NotificationType = 'invitation' | 'trip' | 'itinerary' | 'group' | 'reminder';

export interface AppNotification {
  id: string;
  type: NotificationType;
  title: string;
  body: string;
  read: boolean;
  createdAt: number;
  tripId?: string;
}

export interface ActivityLogEntry {
  id: string;
  tripId?: string;
  text: string;
  icon: string;
  createdAt: number;
}

export type ThemeMode = 'dark' | 'light' | 'system';

export interface Prefs {
  displayName: string;
  theme: ThemeMode;
  language: string;
  currency: string;
  timeZone: string;
  preferences: string[];
  notifications: {
    invitations: boolean;
    tripUpdates: boolean;
    itinerary: boolean;
    group: boolean;
    reminders: boolean;
  };
  dailyReminder: boolean;
}

export interface AppData {
  trips: Trip[];
  activities: Activity[];
  expenses: Expense[];
  packing: PackingItem[];
  members: Member[];
  notifications: AppNotification[];
  activityLog: ActivityLogEntry[];
  savedDestinations: string[];
  prefs: Prefs;
}
