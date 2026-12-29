// Notifications: unread list with filters, mark-all-read and tap to open the related trip.
import React, { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { AppNotification, NotificationType } from '../data/types';
import { relativeTime } from '../utils/format';
import { Screen, PageTitle, Card, Chip, IconBtn, EmptyState, T } from '../components/ui';

type FilterKey = 'all' | 'unread' | NotificationType;

const FILTERS: { key: FilterKey; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'unread', label: 'Unread' },
  { key: 'invitation', label: 'Invitations' },
  { key: 'trip', label: 'Trips' },
  { key: 'itinerary', label: 'Itinerary' },
  { key: 'group', label: 'Group' },
  { key: 'reminder', label: 'Reminders' },
];

const TYPE_ICONS: Record<NotificationType, string> = {
  invitation: 'mail-unread-outline',
  trip: 'airplane-outline',
  itinerary: 'calendar-outline',
  group: 'people-outline',
  reminder: 'alarm-outline',
};

function typeColor(c: any, type: NotificationType): string {
  if (type === 'invitation') return c.secondary;
  if (type === 'trip') return c.primary;
  if (type === 'itinerary') return c.accent;
  if (type === 'group') return c.success;
  return c.warning;
}

function NotificationRow({ item, hasTrip, onPress }: { item: AppNotification; hasTrip: boolean; onPress: () => void }) {
  const { c } = useApp();
  const color = typeColor(c, item.type);
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${item.read ? '' : 'Unread notification: '}${item.title || 'Notification'}`}
      style={({ pressed }) => ({
        flexDirection: 'row', alignItems: 'flex-start', gap: 12, paddingVertical: 12, paddingHorizontal: 8,
        borderRadius: 14, backgroundColor: item.read ? 'transparent' : c.accent + '0D', opacity: pressed ? 0.8 : 1,
      })}
    >
      <View style={{ width: 42, height: 42, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: color + '1F', borderWidth: 1, borderColor: color + '4D' }}>
        <Ionicons name={(TYPE_ICONS[item.type] || 'notifications-outline') as any} size={20} color={color} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Text style={[T.bold, { color: c.text, flex: 1 }]} numberOfLines={2}>{item.title || 'Notification'}</Text>
          {!item.read ? <View style={{ width: 9, height: 9, borderRadius: 5, backgroundColor: c.accent }} /> : null}
        </View>
        {item.body ? <Text style={[T.small, { color: c.textSecondary, marginTop: 2 }]}>{item.body}</Text> : null}
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 5, flexWrap: 'wrap' }}>
          <Text style={[T.small, { color: c.textMuted }]}>{relativeTime(item.createdAt)}</Text>
          {!item.read ? <Text style={[T.tiny, { color: c.accent }]}>NEW</Text> : null}
          {hasTrip ? <Text style={[T.small, { color: c.primary }]}>Open trip</Text> : null}
        </View>
      </View>
      {hasTrip ? <Ionicons name="chevron-forward" size={18} color={c.textMuted} style={{ marginTop: 10 }} /> : null}
    </Pressable>
  );
}

export default function NotificationsPage({ navigation }: any) {
  const { c, data, markNotificationRead, markAllNotificationsRead } = useApp();
  const [filter, setFilter] = useState<FilterKey>('all');
  const notifications = (data.notifications || []).slice().sort((a, b) => b.createdAt - a.createdAt);
  const unread = notifications.filter((n) => !n.read).length;
  const visible = notifications.filter((n) => (filter === 'all' ? true : filter === 'unread' ? !n.read : n.type === filter));
  const tripExists = (id?: string) => !!id && data.trips.some((t) => t.id === id);

  const open = (n: AppNotification) => {
    if (!n.read) markNotificationRead(n.id);
    if (n.tripId && tripExists(n.tripId)) navigation.navigate('TripDetail', { id: n.tripId });
  };

  return (
    <Screen padBottom={48}>
      <PageTitle
        title="Notifications"
        subtitle={unread > 0 ? `${unread} unread ${unread === 1 ? 'notification' : 'notifications'}` : 'You are all caught up'}
        onBack={() => navigation.goBack()}
        right={<IconBtn name="checkmark-done-outline" label="Mark all as read" disabled={unread === 0} color={unread > 0 ? c.accent : undefined} onPress={markAllNotificationsRead} />}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
        {FILTERS.map((f) => (
          <Chip
            key={f.key}
            label={f.key === 'unread' && unread > 0 ? `Unread (${unread})` : f.label}
            active={filter === f.key}
            onPress={() => setFilter(f.key)}
          />
        ))}
      </ScrollView>

      {visible.length === 0 ? (
        filter === 'unread' ? (
          <EmptyState
            icon="checkmark-done-outline"
            title="You are all caught up"
            body="No unread notifications right now."
            actionLabel="Show all notifications"
            onAction={() => setFilter('all')}
          />
        ) : (
          <EmptyState
            icon="notifications-outline"
            title="No notifications yet"
            body="Invitations, trip updates, itinerary changes and reminders will show up here."
          />
        )
      ) : (
        <Card style={{ paddingVertical: 4 }}>
          {visible.map((n, i) => (
            <View key={n.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
              <NotificationRow item={n} hasTrip={tripExists(n.tripId)} onPress={() => open(n)} />
            </View>
          ))}
        </Card>
      )}
    </Screen>
  );
}
