// App-wide state: trips, itinerary, budgets, packing, group, notifications, profile preferences,
// theme and the Supabase auth session. Saved on the device and synced to the signed-in account.
import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { useColorScheme } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Theme } from '../theme/AppTheme';
import { supabase, ensureSession, isAnonymousUser } from '../supabase';
import { emptyData } from '../data/seed';
import { uid } from '../utils/format';
import type {
  Activity, ActivityLogEntry, AppData, AppNotification, Expense, Member, MemberRole, NotificationType,
  PackingItem, Prefs, ThemeMode, Trip,
} from '../data/types';

export const STORAGE_KEY = 'tripsync.v1.data';
const SYNC_KEY = 'tripsync.v1.syncedAt';

export const LIGHT_COLORS: typeof Theme.colors = {
  ...Theme.colors,
  primary: '#2563EB',
  primaryDark: '#1D4ED8',
  primaryLight: '#93C5FD',
  background: '#F2F6FF',
  backgroundSecondary: '#E3EBFB',
  surface: '#FFFFFF',
  card: 'rgba(255,255,255,0.9)',
  overlay: 'rgba(8,13,28,0.45)',
  text: '#0A1230',
  textSecondary: '#3A4A70',
  textMuted: '#66759A',
  textInverse: '#FFFFFF',
  border: 'rgba(10,18,48,0.14)',
  divider: 'rgba(10,18,48,0.08)',
  disabled: '#B9C4DD',
  placeholder: '#7B89AB',
  selection: { active: '#2563EB', inactive: '#66759A' },
  gradient: { ...Theme.colors.gradient, primary: ['#2563EB', '#6D4AFF', '#0EA5E9'] },
};

export type TripInput = Omit<Trip, 'id' | 'archived' | 'createdAt' | 'updatedAt'>;
export type ActivityInput = Pick<Activity, 'day' | 'date' | 'startTime' | 'title' | 'location' | 'description' | 'notes' | 'category' | 'cost'>;
export type ExpenseInput = Pick<Expense, 'title' | 'category' | 'amount' | 'currency' | 'date'>;
export type MemberInput = { name: string; email: string; role: MemberRole };

function isSeedId(value: any): boolean {
  return typeof value === 'string' && value.startsWith('seed-');
}

function normalize(raw: any): AppData {
  const base = emptyData();
  if (!raw || typeof raw !== 'object') return base;
  const prefsRaw = raw.prefs && typeof raw.prefs === 'object' ? raw.prefs : {};
  const theme: ThemeMode = prefsRaw.theme === 'light' || prefsRaw.theme === 'system' ? prefsRaw.theme : 'dark';
  const notSeedTrip = (x: any) => x && !isSeedId(x.tripId);
  return {
    trips: Array.isArray(raw.trips) ? raw.trips.filter((t: any) => t && !isSeedId(t.id)) : [],
    activities: Array.isArray(raw.activities) ? raw.activities.filter(notSeedTrip) : [],
    expenses: Array.isArray(raw.expenses) ? raw.expenses.filter(notSeedTrip) : [],
    packing: Array.isArray(raw.packing) ? raw.packing.filter(notSeedTrip) : [],
    members: Array.isArray(raw.members) ? raw.members.filter(notSeedTrip) : [],
    notifications: Array.isArray(raw.notifications) ? raw.notifications.filter((n: any) => n && !isSeedId(n.tripId)) : [],
    activityLog: Array.isArray(raw.activityLog) ? raw.activityLog.filter((l: any) => l && !isSeedId(l.tripId)) : [],
    savedDestinations: Array.isArray(raw.savedDestinations) ? raw.savedDestinations.filter((x: any) => typeof x === 'string') : [],
    prefs: {
      ...base.prefs,
      ...prefsRaw,
      theme,
      preferences: Array.isArray(prefsRaw.preferences) ? prefsRaw.preferences.filter((x: any) => typeof x === 'string') : [],
      notifications: { ...base.prefs.notifications, ...(prefsRaw.notifications && typeof prefsRaw.notifications === 'object' ? prefsRaw.notifications : {}) },
    },
  };
}

function logEntry(d: AppData, text: string, icon: string, tripId?: string): AppData {
  const entry: ActivityLogEntry = { id: uid(), text, icon, tripId, createdAt: Date.now() };
  return { ...d, activityLog: [entry, ...d.activityLog].slice(0, 60) };
}

function notifyIf(d: AppData, type: NotificationType, title: string, body: string, tripId?: string): AppData {
  const p = d.prefs.notifications;
  const allowed =
    type === 'invitation' ? p.invitations :
    type === 'trip' ? p.tripUpdates :
    type === 'itinerary' ? p.itinerary :
    type === 'group' ? p.group : p.reminders;
  if (!allowed) return d;
  const n: AppNotification = { id: uid(), type, title, body, read: false, createdAt: Date.now(), tripId };
  return { ...d, notifications: [n, ...d.notifications].slice(0, 80) };
}

export interface AppContextValue {
  c: typeof Theme.colors;
  resolvedMode: 'dark' | 'light';
  loaded: boolean;
  data: AppData;
  user: any;
  authReady: boolean;
  signOut: () => Promise<void>;
  clearLocalData: () => Promise<void>;
  reload: () => Promise<void>;
  createTrip: (input: TripInput) => Trip;
  updateTrip: (id: string, patch: Partial<Trip>) => void;
  duplicateTrip: (id: string) => string;
  archiveTrip: (id: string, archived: boolean) => void;
  deleteTrip: (id: string) => void;
  addActivity: (tripId: string, input: ActivityInput) => void;
  updateActivity: (id: string, patch: Partial<Activity>) => void;
  deleteActivity: (id: string) => void;
  moveActivity: (id: string, dir: -1 | 1) => void;
  addExpense: (tripId: string, input: ExpenseInput) => void;
  deleteExpense: (id: string) => void;
  addPackingItem: (tripId: string, name: string, category: string) => void;
  addPackingItems: (tripId: string, items: { name: string; category: string }[]) => void;
  togglePacking: (id: string) => void;
  deletePackingItem: (id: string) => void;
  addMember: (tripId: string, input: MemberInput) => void;
  updateMemberRole: (id: string, role: MemberRole) => void;
  acceptInvitation: (id: string) => void;
  removeMember: (id: string) => void;
  toggleSavedDestination: (id: string) => void;
  markNotificationRead: (id: string) => void;
  markAllNotificationsRead: () => void;
  updatePrefs: (patch: Partial<Prefs>) => void;
}

const AppContext = createContext<AppContextValue | null>(null);

export function AppProvider({ children }: { children: React.ReactNode }) {
  const scheme = useColorScheme();
  const [data, setData] = useState<AppData>(() => emptyData());
  const [loaded, setLoaded] = useState(false);
  const [user, setUser] = useState<any>(null);
  const [authReady, setAuthReady] = useState(false);
  const dataRef = useRef<AppData>(data);
  const userIdRef = useRef<string | null>(null);
  const syncedAtRef = useRef(0);
  const pushTimer = useRef<any>(null);

  const stampKey = (id: string) => `${SYNC_KEY}:${id}`;

  const applyLocal = useCallback((next: AppData) => {
    dataRef.current = next;
    setData(next);
    AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
  }, []);

  const loadFromStorage = useCallback(async () => {
    try {
      const raw = await AsyncStorage.getItem(STORAGE_KEY);
      if (raw) {
        const next = normalize(JSON.parse(raw));
        dataRef.current = next;
        setData(next);
        return;
      }
    } catch {
      /* storage unavailable */
    }
    const empty = emptyData();
    dataRef.current = empty;
    setData(empty);
  }, []);

  const pushNow = useCallback(async () => {
    const currentUserId = userIdRef.current;
    if (!currentUserId) return;
    try {
      const now = new Date().toISOString();
      const { data: row, error } = await supabase
        .from('app_state')
        .upsert({ user_id: currentUserId, data: dataRef.current, updated_at: now }, { onConflict: 'user_id' })
        .select('updated_at')
        .single();
      if (error || !row) return;
      const stamp = Date.parse(row.updated_at) || Date.now();
      if (stamp >= syncedAtRef.current) {
        syncedAtRef.current = stamp;
        AsyncStorage.setItem(stampKey(currentUserId), String(stamp)).catch(() => undefined);
      }
    } catch {
      /* offline: the device copy stays current and the next change retries */
    }
  }, []);

  const schedulePush = useCallback(() => {
    if (!userIdRef.current) return;
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pushTimer.current = setTimeout(() => {
      pushTimer.current = null;
      void pushNow();
    }, 600);
  }, [pushNow]);

  const pullForUser = useCallback(async (account: any, pushLocalIfEmpty: boolean) => {
    if (!account) return;
    const switching = userIdRef.current !== account.id;
    userIdRef.current = account.id;
    if (switching) {
      try {
        const saved = await AsyncStorage.getItem(stampKey(account.id));
        syncedAtRef.current = Number(saved) || 0;
      } catch {
        syncedAtRef.current = 0;
      }
    }
    try {
      const { data: row, error } = await supabase
        .from('app_state')
        .select('data, updated_at')
        .eq('user_id', account.id)
        .maybeSingle();
      if (error) return;
      const remoteAt = row && row.updated_at ? Date.parse(row.updated_at) || 0 : 0;
      const remote = row && row.data && typeof row.data === 'object' ? normalize(row.data) : null;
      const hasRemote = !!remote && (
        remote.trips.length > 0 || remote.expenses.length > 0 || remote.savedDestinations.length > 0 ||
        remote.activityLog.length > 0 || remote.members.length > 0 || remote.packing.length > 0 || remote.notifications.length > 0
      );
      const local = dataRef.current;
      const hasLocal = local.trips.length > 0 || local.expenses.length > 0 || local.savedDestinations.length > 0 ||
        local.activityLog.length > 0 || local.members.length > 0 || local.packing.length > 0 || local.notifications.length > 0;
      if (hasRemote && remote && remoteAt > syncedAtRef.current) {
        syncedAtRef.current = remoteAt;
        AsyncStorage.setItem(stampKey(account.id), String(remoteAt)).catch(() => undefined);
        applyLocal(remote);
      } else if (pushLocalIfEmpty && !hasRemote && hasLocal) {
        await pushNow();
      }
    } catch {
      /* offline: keep the device copy */
    }
  }, [applyLocal, pushNow]);

  useEffect(() => {
    let alive = true;
    let sub: any = null;
    (async () => {
      await loadFromStorage();
      if (!alive) return;
      setLoaded(true);
      let account: any = null;
      try {
        const res = await supabase.auth.getSession();
        account = res && res.data && res.data.session ? res.data.session.user : null;
        if (!account) {
          const session = await ensureSession();
          account = session && session.user ? session.user : null;
        }
      } catch {
        /* offline */
      }
      if (!alive) return;
      setUser(account && !isAnonymousUser(account) ? account : null);
      setAuthReady(true);
      if (account) await pullForUser(account, true);
      if (!alive) return;
      try {
        sub = supabase.auth.onAuthStateChange((_event: string, session: any) => {
          if (!alive) return;
          const nextUser = session && session.user ? session.user : null;
          setUser(nextUser && !isAnonymousUser(nextUser) ? nextUser : null);
          if (!nextUser) {
            userIdRef.current = null;
            return;
          }
          if (nextUser.id !== userIdRef.current) {
            void pullForUser(nextUser, true);
          }
        });
      } catch {
        /* ignore */
      }
    })();
    return () => {
      alive = false;
      if (pushTimer.current) clearTimeout(pushTimer.current);
      try {
        if (sub && sub.data && sub.data.subscription) sub.data.subscription.unsubscribe();
      } catch {
        /* ignore */
      }
    };
  }, [loadFromStorage, pullForUser]);

  const mutate = useCallback((fn: (d: AppData) => AppData) => {
    setData((prev) => {
      const next = fn(prev);
      if (next === prev) return prev;
      dataRef.current = next;
      AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next)).catch(() => undefined);
      schedulePush();
      return next;
    });
  }, [schedulePush]);

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut();
    } catch {
      /* ignore */
    }
    userIdRef.current = null;
    setUser(null);
  }, []);

  const clearLocalData = useCallback(async () => {
    try {
      await AsyncStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
    syncedAtRef.current = 0;
    const empty = emptyData();
    dataRef.current = empty;
    setData(empty);
  }, []);

  const createTrip = useCallback((input: TripInput): Trip => {
    const now = Date.now();
    const trip: Trip = { ...input, id: uid(), archived: false, createdAt: now, updatedAt: now };
    mutate((d) => {
      const owner: Member = {
        id: uid(), tripId: trip.id, name: d.prefs.displayName || 'You', email: 'you@tripsync.app', role: 'Owner', status: 'Active',
      };
      const next: AppData = { ...d, trips: [trip, ...d.trips], members: [...d.members, owner] };
      return logEntry(next, `You created ${trip.name}`, 'airplane-outline', trip.id);
    });
    return trip;
  }, [mutate]);

  const updateTrip = useCallback((id: string, patch: Partial<Trip>) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === id);
      if (!trip) return d;
      const updated: Trip = { ...trip, ...patch, updatedAt: Date.now() };
      const next: AppData = { ...d, trips: d.trips.map((t) => (t.id === id ? updated : t)) };
      return logEntry(next, `You updated the details of ${updated.name}`, 'create-outline', id);
    });
  }, [mutate]);

  const duplicateTrip = useCallback((id: string): string => {
    const copyId = uid();
    mutate((d) => {
      const src = d.trips.find((t) => t.id === id);
      if (!src) return d;
      const now = Date.now();
      const copy: Trip = { ...src, id: copyId, name: `${src.name} (copy)`, archived: false, createdAt: now, updatedAt: now };
      const acts: Activity[] = d.activities.filter((a) => a.tripId === id).map((a) => ({ ...a, id: uid(), tripId: copyId }));
      const exps: Expense[] = d.expenses.filter((e) => e.tripId === id).map((e) => ({ ...e, id: uid(), tripId: copyId }));
      const packs: PackingItem[] = d.packing.filter((p) => p.tripId === id).map((p) => ({ ...p, id: uid(), tripId: copyId, packed: false }));
      const mems: Member[] = d.members.filter((m) => m.tripId === id).map((m) => ({ ...m, id: uid(), tripId: copyId }));
      const next: AppData = {
        ...d,
        trips: [copy, ...d.trips],
        activities: [...d.activities, ...acts],
        expenses: [...d.expenses, ...exps],
        packing: [...d.packing, ...packs],
        members: [...d.members, ...mems],
      };
      return logEntry(next, `You duplicated ${src.name}`, 'copy-outline', copyId);
    });
    return copyId;
  }, [mutate]);

  const archiveTrip = useCallback((id: string, archived: boolean) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === id);
      if (!trip) return d;
      const updated: Trip = { ...trip, archived, updatedAt: Date.now() };
      let next: AppData = { ...d, trips: d.trips.map((t) => (t.id === id ? updated : t)) };
      next = logEntry(next, `${archived ? 'Archived' : 'Restored'} ${trip.name}`, 'archive-outline', id);
      if (archived) next = notifyIf(next, 'trip', 'Trip archived', `${trip.name} was moved to your archive.`, id);
      return next;
    });
  }, [mutate]);

  const deleteTrip = useCallback((id: string) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === id);
      if (!trip) return d;
      return {
        ...d,
        trips: d.trips.filter((t) => t.id !== id),
        activities: d.activities.filter((a) => a.tripId !== id),
        expenses: d.expenses.filter((e) => e.tripId !== id),
        packing: d.packing.filter((p) => p.tripId !== id),
        members: d.members.filter((m) => m.tripId !== id),
        activityLog: d.activityLog.filter((l) => l.tripId !== id),
      };
    });
  }, [mutate]);

  const addActivity = useCallback((tripId: string, input: ActivityInput) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === tripId);
      if (!trip) return d;
      const sameDay = d.activities.filter((a) => a.tripId === tripId && a.day === input.day);
      const order = sameDay.reduce((m, a) => Math.max(m, a.order), -1) + 1;
      const act: Activity = { ...input, id: uid(), tripId, order };
      let next: AppData = { ...d, activities: [...d.activities, act] };
      next = logEntry(next, `You added "${act.title}" to the ${trip.name} itinerary`, 'calendar-outline', tripId);
      next = notifyIf(next, 'itinerary', 'Itinerary updated', `"${act.title}" was added to ${trip.name}.`, tripId);
      return next;
    });
  }, [mutate]);

  const updateActivity = useCallback((id: string, patch: Partial<Activity>) => {
    mutate((d) => {
      const act = d.activities.find((a) => a.id === id);
      if (!act) return d;
      const updated: Activity = { ...act, ...patch };
      const trip = d.trips.find((t) => t.id === act.tripId);
      let next: AppData = { ...d, activities: d.activities.map((a) => (a.id === id ? updated : a)) };
      next = logEntry(next, `You updated "${updated.title}" on the ${trip ? trip.name : ''} itinerary`, 'calendar-outline', act.tripId);
      next = notifyIf(next, 'itinerary', 'Itinerary updated', `"${updated.title}" was changed in ${trip ? trip.name : 'a trip'}.`, act.tripId);
      return next;
    });
  }, [mutate]);

  const deleteActivity = useCallback((id: string) => {
    mutate((d) => {
      const act = d.activities.find((a) => a.id === id);
      if (!act) return d;
      const trip = d.trips.find((t) => t.id === act.tripId);
      let next: AppData = { ...d, activities: d.activities.filter((a) => a.id !== id) };
      next = logEntry(next, `You removed "${act.title}" from the ${trip ? trip.name : ''} itinerary`, 'calendar-outline', act.tripId);
      next = notifyIf(next, 'itinerary', 'Itinerary updated', `"${act.title}" was removed from ${trip ? trip.name : 'a trip'}.`, act.tripId);
      return next;
    });
  }, [mutate]);

  const moveActivity = useCallback((id: string, dir: -1 | 1) => {
    mutate((d) => {
      const act = d.activities.find((a) => a.id === id);
      if (!act) return d;
      const list = d.activities
        .filter((a) => a.tripId === act.tripId && a.day === act.day)
        .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id));
      const i = list.findIndex((a) => a.id === id);
      const j = i + dir;
      if (i < 0 || j < 0 || j >= list.length) return d;
      const reordered = list.slice();
      const tmp = reordered[i];
      reordered[i] = reordered[j];
      reordered[j] = tmp;
      const orderById: Record<string, number> = {};
      reordered.forEach((a, idx) => { orderById[a.id] = idx; });
      return { ...d, activities: d.activities.map((a) => (orderById[a.id] !== undefined ? { ...a, order: orderById[a.id] } : a)) };
    });
  }, [mutate]);

  const addExpense = useCallback((tripId: string, input: ExpenseInput) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === tripId);
      if (!trip) return d;
      const exp: Expense = { ...input, id: uid(), tripId, createdAt: Date.now() };
      let next: AppData = { ...d, expenses: [...d.expenses, exp] };
      next = logEntry(next, `You added "${exp.title}" to ${trip.name}`, 'wallet-outline', tripId);
      return next;
    });
  }, [mutate]);

  const deleteExpense = useCallback((id: string) => {
    mutate((d) => {
      const exp = d.expenses.find((e) => e.id === id);
      if (!exp) return d;
      let next: AppData = { ...d, expenses: d.expenses.filter((e) => e.id !== id) };
      next = logEntry(next, `You removed the expense "${exp.title}"`, 'wallet-outline', exp.tripId);
      return next;
    });
  }, [mutate]);

  const addPackingItem = useCallback((tripId: string, name: string, category: string) => {
    mutate((d) => {
      const clean = String(name || '').trim();
      if (!clean) return d;
      const item: PackingItem = { id: uid(), tripId, name: clean, category: category || 'Other', packed: false };
      let next: AppData = { ...d, packing: [...d.packing, item] };
      next = logEntry(next, `You added "${clean}" to the packing list`, 'bag-check-outline', tripId);
      return next;
    });
  }, [mutate]);

  const addPackingItems = useCallback((tripId: string, items: { name: string; category: string }[]) => {
    mutate((d) => {
      if (!items.length) return d;
      const created: PackingItem[] = items.map((it) => ({ id: uid(), tripId, name: it.name, category: it.category || 'Other', packed: false }));
      let next: AppData = { ...d, packing: [...d.packing, ...created] };
      next = logEntry(next, `You added ${created.length} items to the packing list`, 'bag-check-outline', tripId);
      return next;
    });
  }, [mutate]);

  const togglePacking = useCallback((id: string) => {
    mutate((d) => ({ ...d, packing: d.packing.map((p) => (p.id === id ? { ...p, packed: !p.packed } : p)) }));
  }, [mutate]);

  const deletePackingItem = useCallback((id: string) => {
    mutate((d) => ({ ...d, packing: d.packing.filter((p) => p.id !== id) }));
  }, [mutate]);

  const addMember = useCallback((tripId: string, input: MemberInput) => {
    mutate((d) => {
      const trip = d.trips.find((t) => t.id === tripId);
      if (!trip) return d;
      const member: Member = {
        id: uid(), tripId, name: input.name.trim(), email: input.email.trim().toLowerCase(), role: input.role, status: 'Invited',
      };
      let next: AppData = { ...d, members: [...d.members, member] };
      next = logEntry(next, `You invited ${member.name} to ${trip.name} as ${member.role}`, 'person-add-outline', tripId);
      next = notifyIf(next, 'group', 'Invite sent', `${member.name} was invited to ${trip.name} as ${member.role}.`, tripId);
      return next;
    });
  }, [mutate]);

  const updateMemberRole = useCallback((id: string, role: MemberRole) => {
    mutate((d) => {
      const member = d.members.find((m) => m.id === id);
      if (!member || member.role === 'Owner') return d;
      const updated: Member = { ...member, role };
      let next: AppData = { ...d, members: d.members.map((m) => (m.id === id ? updated : m)) };
      const trip = d.trips.find((t) => t.id === member.tripId);
      next = logEntry(next, `You changed ${member.name}'s role to ${role}${trip ? ` on ${trip.name}` : ''}`, 'people-outline', member.tripId);
      next = notifyIf(next, 'group', 'Group role changed', `${member.name} is now ${role} on ${trip ? trip.name : 'a trip'}.`, member.tripId);
      return next;
    });
  }, [mutate]);

  const acceptInvitation = useCallback((id: string) => {
    mutate((d) => {
      const member = d.members.find((m) => m.id === id);
      if (!member || member.status === 'Active') return d;
      const updated: Member = { ...member, status: 'Active' };
      const trip = d.trips.find((t) => t.id === member.tripId);
      let next: AppData = { ...d, members: d.members.map((m) => (m.id === id ? updated : m)) };
      next = logEntry(next, `${member.name} joined ${trip ? trip.name : 'the trip'} as ${member.role}`, 'people-outline', member.tripId);
      next = notifyIf(next, 'invitation', 'Invitation accepted', `${member.name} joined ${trip ? trip.name : 'a trip'} as ${member.role}.`, member.tripId);
      return next;
    });
  }, [mutate]);

  const removeMember = useCallback((id: string) => {
    mutate((d) => {
      const member = d.members.find((m) => m.id === id);
      if (!member || member.role === 'Owner') return d;
      const trip = d.trips.find((t) => t.id === member.tripId);
      let next: AppData = { ...d, members: d.members.filter((m) => m.id !== id) };
      next = logEntry(next, `You removed ${member.name}${trip ? ` from ${trip.name}` : ''}`, 'person-remove-outline', member.tripId);
      return next;
    });
  }, [mutate]);

  const toggleSavedDestination = useCallback((id: string) => {
    mutate((d) => {
      const has = d.savedDestinations.includes(id);
      return { ...d, savedDestinations: has ? d.savedDestinations.filter((x) => x !== id) : [...d.savedDestinations, id] };
    });
  }, [mutate]);

  const markNotificationRead = useCallback((id: string) => {
    mutate((d) => ({ ...d, notifications: d.notifications.map((n) => (n.id === id ? { ...n, read: true } : n)) }));
  }, [mutate]);

  const markAllNotificationsRead = useCallback(() => {
    mutate((d) => ({ ...d, notifications: d.notifications.map((n) => ({ ...n, read: true })) }));
  }, [mutate]);

  const updatePrefs = useCallback((patch: Partial<Prefs>) => {
    mutate((d) => ({ ...d, prefs: { ...d.prefs, ...patch } }));
  }, [mutate]);

  const reload = useCallback(async () => {
    await loadFromStorage();
    const currentUserId = userIdRef.current;
    if (currentUserId) await pullForUser({ id: currentUserId }, true);
  }, [loadFromStorage, pullForUser]);

  const resolvedMode: 'dark' | 'light' = data.prefs.theme === 'system' ? (scheme === 'light' ? 'light' : 'dark') : data.prefs.theme;
  const c = resolvedMode === 'light' ? LIGHT_COLORS : Theme.colors;

  const value = useMemo<AppContextValue>(() => ({
    c, resolvedMode, loaded, data, user, authReady,
    signOut, clearLocalData, reload,
    createTrip, updateTrip, duplicateTrip, archiveTrip, deleteTrip,
    addActivity, updateActivity, deleteActivity, moveActivity,
    addExpense, deleteExpense,
    addPackingItem, addPackingItems, togglePacking, deletePackingItem,
    addMember, updateMemberRole, acceptInvitation, removeMember,
    toggleSavedDestination, markNotificationRead, markAllNotificationsRead, updatePrefs,
  }), [
    c, resolvedMode, loaded, data, user, authReady,
    signOut, clearLocalData, reload,
    createTrip, updateTrip, duplicateTrip, archiveTrip, deleteTrip,
    addActivity, updateActivity, deleteActivity, moveActivity,
    addExpense, deleteExpense,
    addPackingItem, addPackingItems, togglePacking, deletePackingItem,
    addMember, updateMemberRole, acceptInvitation, removeMember,
    toggleSavedDestination, markNotificationRead, markAllNotificationsRead, updatePrefs,
  ]);

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
}

export function useApp(): AppContextValue {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
