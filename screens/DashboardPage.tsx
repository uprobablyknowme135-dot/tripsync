// Dashboard: greeting, hero, quick actions, totals, next trips, AI entry and recent activity.
import React, { useEffect, useRef, useState } from 'react';
import { Animated, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import { useApp } from '../contexts/AppContext';
import type { ActivityLogEntry, Trip } from '../data/types';
import { TRIP_GRADIENTS } from '../data/seed';
import { convertCurrency, daysUntil, formatDate, formatDateRange, relativeTime, todayISO, tripDays } from '../utils/format';
import HeroImage from '../components/HeroImage';
import { Screen, Card, Tag, IconBtn, Btn, EmptyState, SectionHead, BrandGradient, T, useUI } from '../components/ui';

const LOGO_URL = 'https://snappai.co/api/v3/apps/1798476729918-2lykhh/icon?size=512';
const DASHBOARD_HERO = 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/dashboard_hero.jpg';
const TRIPS_EMPTY_IMAGE = 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/trips_empty.jpg';

function gradientFor(id: string): [string, string] {
  const hash = id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return TRIP_GRADIENTS[hash % TRIP_GRADIENTS.length] || TRIP_GRADIENTS[0];
}

function QuickAction({ icon, label, onPress }: { icon: string; label: string; onPress: () => void }) {
  const { c } = useApp();
  return (
    <Card onPress={onPress} style={{ alignItems: 'center', gap: 8, paddingVertical: 14, paddingHorizontal: 8 }}>
      <View style={{ width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '1F' }}>
        <Ionicons name={icon as any} size={22} color={c.primary} />
      </View>
      <Text style={[T.label, { color: c.text, textAlign: 'center' }]} numberOfLines={1}>{label}</Text>
    </Card>
  );
}

function StatTile({ label, value, caption, icon, onPress }: { label: string; value: string; caption?: string; icon: string; onPress?: () => void }) {
  const { c } = useApp();
  return (
    <Card onPress={onPress} style={{ gap: 6 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Ionicons name={icon as any} size={15} color={c.primary} />
        <Text style={[T.tiny, { color: c.textMuted, flex: 1 }]} numberOfLines={1}>{label.toUpperCase()}</Text>
      </View>
      <Text style={[T.num, { color: c.text }]} numberOfLines={1}>{value}</Text>
      {caption ? <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{caption}</Text> : null}
    </Card>
  );
}

function UpcomingCard({ trip, onPress }: { trip: Trip; onPress: (t: Trip) => void }) {
  const { c } = useApp();
  const until = daysUntil(trip.startDate);
  const grad = gradientFor(trip.id);
  const days = Math.max(1, tripDays(trip.startDate, trip.endDate));
  const untilText = until === null ? '' : until <= 0 ? 'Starts today' : `In ${until} ${until === 1 ? 'day' : 'days'}`;
  return (
    <Card onPress={() => onPress(trip)} style={{ width: 250, gap: 8 }}>
      <BrandGradient colors={[grad[0], grad[1]] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0 }} style={{ height: 5, width: 52, borderRadius: 3 }} />
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
        {untilText ? <Tag label={untilText} color={c.accent} /> : null}
        <Tag label={trip.type || 'Other'} color={c.primary} />
      </View>
      <Text style={[T.h3, { color: c.text }]} numberOfLines={1}>{trip.name || 'Untitled trip'}</Text>
      <Text style={[T.small, { color: c.textSecondary }]} numberOfLines={1}>{trip.destination || 'No destination'}</Text>
      <Text style={[T.small, { color: c.textMuted }]}>{formatDateRange(trip.startDate, trip.endDate)} - {days} {days === 1 ? 'day' : 'days'}</Text>
    </Card>
  );
}

function LogRow({ entry }: { entry: ActivityLogEntry }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9 }}>
      <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '1A' }}>
        <Ionicons name={(entry.icon || 'sparkles-outline') as any} size={18} color={c.primary} />
      </View>
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.small, { color: c.text }]}>{entry.text || 'Activity'}</Text>
        <Text style={[T.small, { color: c.textMuted }]}>{relativeTime(entry.createdAt)}</Text>
      </View>
    </View>
  );
}

function AiSpotlight({ onPress }: { onPress: () => void }) {
  const { c } = useApp();
  const pulse = useRef(new Animated.Value(0.55)).current;
  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(pulse, { toValue: 0.55, duration: 900, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);
  return (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel="Open the AI assistant" style={({ pressed }) => ({ opacity: pressed ? 0.86 : 1 })}>
      <BrandGradient colors={[c.primary, c.secondary] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ borderRadius: 22, padding: 18, flexDirection: 'row', alignItems: 'center', gap: 14 }}>
        <Animated.View style={{ width: 52, height: 52, borderRadius: 26, backgroundColor: 'rgba(255,255,255,0.2)', alignItems: 'center', justifyContent: 'center', opacity: pulse }}>
          <Ionicons name="sparkles" size={26} color="#FFFFFF" />
        </Animated.View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.h3, { color: '#FFFFFF' }]}>Ask Sync anything about your trip</Text>
          <Text style={[T.small, { color: 'rgba(255,255,255,0.9)', marginTop: 2 }]}>Itineraries, budgets, packing lists and destination ideas.</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color="#FFFFFF" />
      </BrandGradient>
    </Pressable>
  );
}

export default function DashboardPage({ navigation }: any) {
  const { c, data, user, reload } = useApp();
  const { width } = useUI();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    try { await reload(); } finally { setRefreshing(false); }
  };

  const today = todayISO();
  const hour = new Date().getHours();
  const greeting = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';
  const firstName = (data.prefs.displayName || 'Traveler').split(' ')[0] || 'Traveler';
  const trips = data.trips || [];
  const activeTrips = trips.filter((t) => !t.archived);
  const upcoming = activeTrips.filter((t) => t.endDate >= today).sort((a, b) => a.startDate.localeCompare(b.startDate));
  const next = upcoming[0];
  const nextIn = next ? Math.max(0, daysUntil(next.startDate) ?? 0) : null;

  const countrySet = new Set<string>();
  activeTrips.forEach((t) => {
    const parts = (t.destination || '').split(',');
    const name = (parts.length > 1 ? parts[parts.length - 1] : parts[0] || '').trim();
    if (name) countrySet.add(name.toLowerCase());
  });

  const cur = data.prefs.currency || 'USD';
  let totalSpent = 0;
  (data.expenses || []).forEach((e) => { totalSpent += convertCurrency(e.amount, e.currency, cur); });
  const approx = (data.expenses || []).some((e) => e.currency !== cur);

  const unread = (data.notifications || []).filter((n) => !n.read).length;
  const log = (data.activityLog || []).slice(0, 5);
  const tileBasis = width >= 900 ? '22%' : '46%';

  return (
    <Screen onRefresh={onRefresh} refreshing={refreshing} padBottom={100}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 4 }}>
        <Image source={{ uri: LOGO_URL }} contentFit="cover" style={{ width: 40, height: 40, borderRadius: 11 }} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.h2, { color: c.text }]}>TripSync</Text>
          <Text style={[T.small, { color: c.textMuted }]}>Your world. In sync.</Text>
        </View>
        <IconBtn name="notifications-outline" label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} badge={unread} onPress={() => navigation.navigate('Notifications')} />
      </View>

      <View style={{ gap: 2 }}>
        <Text style={[T.small, { color: c.textMuted }]}>{formatDate(today, { weekday: true, month: 'long' })}</Text>
        <Text style={[T.h1, { color: c.text }]}>{greeting}, {firstName}</Text>
      </View>

      <HeroImage
        uri={DASHBOARD_HERO}
        title="Your world. In sync."
        subtitle={next ? `Next up: ${next.name} in ${nextIn === 0 ? '0 days' : `${nextIn} ${nextIn === 1 ? 'day' : 'days'}`}` : 'Start planning your next escape with Sync.'}
        height={width >= 700 ? 250 : 210}
      />

      <View style={{ flexDirection: 'row', gap: 10 }}>
        <View style={{ flex: 1 }}><QuickAction icon="add-circle-outline" label="New trip" onPress={() => navigation.navigate('Trips', { openCreate: true })} /></View>
        <View style={{ flex: 1 }}><QuickAction icon="sparkles-outline" label="Ask Sync" onPress={() => navigation.navigate('AI')} /></View>
        <View style={{ flex: 1 }}><QuickAction icon="compass-outline" label="Explore" onPress={() => navigation.navigate('Explore')} /></View>
        <View style={{ flex: 1 }}><QuickAction icon="stats-chart-outline" label="Reports" onPress={() => navigation.navigate('BudgetReports')} /></View>
      </View>

      {activeTrips.length === 0 && trips.length === 0 ? (
        <EmptyState
          imageUri={TRIPS_EMPTY_IMAGE}
          imageHeight={236}
          title="Your first trip starts here"
          body="Create a trip and Sync helps you plan the days, the budget and what to pack."
          actionLabel="Create your first trip"
          onAction={() => navigation.navigate('Trips', { openCreate: true })}
        />
      ) : (
        <>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
            <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
              <StatTile icon="airplane-outline" label="Upcoming trips" value={String(upcoming.length)} caption={next ? `Next: ${next.destination}` : 'Nothing booked yet'} onPress={() => navigation.navigate('Trips')} />
            </View>
            <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
              <StatTile icon="globe-outline" label="Countries" value={String(countrySet.size)} caption="Across your active trips" onPress={() => navigation.navigate('Explore')} />
            </View>
            <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
              <StatTile icon="wallet-outline" label="Total spent" value={`${cur} ${Math.round(totalSpent)}`} caption={approx ? 'Converted, approximate' : 'All trips combined'} onPress={() => navigation.navigate('BudgetReports')} />
            </View>
            <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
              <StatTile icon="hourglass-outline" label="Days to next trip" value={nextIn === null ? 'None' : String(nextIn)} caption={next ? next.name : 'Plan a trip to fill this in'} onPress={next ? () => navigation.navigate('TripDetail', { id: next.id }) : () => navigation.navigate('Trips')} />
            </View>
          </View>

          {upcoming.length > 0 ? (
            <View>
              <SectionHead
                title="Upcoming trips"
                subtitle="Your next departures"
                action={<Btn title="See all" variant="ghost" small onPress={() => navigation.navigate('Trips')} />}
              />
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'stretch', gap: 12, paddingRight: 4 }}>
                {upcoming.map((t) => (
                  <UpcomingCard key={t.id} trip={t} onPress={(x) => navigation.navigate('TripDetail', { id: x.id })} />
                ))}
              </ScrollView>
            </View>
          ) : null}

          <AiSpotlight onPress={() => navigation.navigate('AI')} />

          <View>
            <SectionHead title="Recent activity" subtitle="What changed lately" />
            <Card style={{ paddingVertical: 8 }}>
              {log.length === 0 ? (
                <Text style={[T.small, { color: c.textMuted, paddingVertical: 8 }]}>Your trip changes will show up here.</Text>
              ) : (
                log.map((entry, i) => (
                  <View key={entry.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
                    <LogRow entry={entry} />
                  </View>
                ))
              )}
            </Card>
          </View>
        </>
      )}

      <Text style={[T.small, { color: c.textMuted, textAlign: 'center' }]}>
        {user ? `Signed in as ${user.email || 'your account'}. Your trips sync to your account.` : 'You are using guest mode. Your trips are saved on this device.'}
      </Text>
    </Screen>
  );
}
