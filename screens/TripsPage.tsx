// My Trips: search, filter, duplicate, archive and delete trips.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Trip } from '../data/types';
import { TRIP_GRADIENTS } from '../data/seed';
import { daysUntil, formatDateRange, formatMoney, todayISO, tripDays } from '../utils/format';
import { tripBudgetSummary } from '../utils/budget';
import { Screen, PageTitle, Card, Field, Chip, Tag, Btn, IconBtn, ProgressBar, EmptyState, Sheet, confirmAction, BrandGradient, useUI, T } from '../components/ui';

const TRIPS_EMPTY_IMAGE = 'https://snappbundlestorage.blob.core.windows.net/app-assets/1798476729918-2lykhh/art/trips_empty.jpg';
const FILTERS = ['All', 'Upcoming', 'Past', 'Archived'];

function gradientFor(id: string): [string, string] {
  const hash = id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  return TRIP_GRADIENTS[hash % TRIP_GRADIENTS.length] || TRIP_GRADIENTS[0];
}

function tripStatus(trip: Trip): { label: string; colorKey: 'warning' | 'muted' | 'accent' } {
  if (trip.archived) return { label: 'Archived', colorKey: 'warning' };
  const today = todayISO();
  if (trip.endDate < today) return { label: 'Completed', colorKey: 'muted' };
  const until = daysUntil(trip.startDate);
  if (until === 0) return { label: 'Starts today', colorKey: 'accent' };
  return { label: `In ${until} ${until === 1 ? 'day' : 'days'}`, colorKey: 'accent' };
}

function TripCard({ trip, onOpen, onMenu }: { trip: Trip; onOpen: (t: Trip) => void; onMenu: (t: Trip) => void }) {
  const { c, data } = useApp();
  const days = Math.max(1, tripDays(trip.startDate, trip.endDate));
  const summary = tripBudgetSummary(trip, data.expenses);
  const pct = trip.budget > 0 ? summary.spent / trip.budget : 0;
  const grad = gradientFor(trip.id);
  const status = tripStatus(trip);
  const statusColor = status.colorKey === 'warning' ? c.warning : status.colorKey === 'muted' ? c.textSecondary : c.accent;
  return (
    <Card onPress={() => onOpen(trip)} style={{ gap: 10 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
        <View style={{ width: 44, height: 44, borderRadius: 14, alignItems: 'center', justifyContent: 'center', backgroundColor: grad[0] + '2E', borderWidth: 1, borderColor: grad[0] + '55' }}>
          <Ionicons name="airplane-outline" size={22} color={c.primary} />
        </View>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Text style={[T.h3, { color: c.text }]} numberOfLines={1}>{trip.name || 'Untitled trip'}</Text>
          <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{trip.destination || 'No destination'}</Text>
        </View>
        <IconBtn name="ellipsis-horizontal" label={`Options for ${trip.name || 'trip'}`} onPress={() => onMenu(trip)} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <Tag label={status.label} color={statusColor} />
        <Tag label={trip.type || 'Other'} color={c.primary} />
        <Text style={[T.label, { color: c.textSecondary }]}>{formatDateRange(trip.startDate, trip.endDate)}</Text>
      </View>
      <Text style={[T.small, { color: c.textMuted }]}>
        {days} {days === 1 ? 'day' : 'days'} - {trip.travellers || 1} {(trip.travellers || 1) === 1 ? 'traveller' : 'travellers'}
      </Text>
      {trip.budget > 0 ? (
        <View style={{ gap: 4 }}>
          <ProgressBar value={pct} color={pct > 1 ? c.danger : pct > 0.85 ? c.warning : c.primary} height={6} />
          <Text style={[T.small, { color: c.textMuted }]}>
            {formatMoney(summary.spent, trip.currency)} of {formatMoney(trip.budget, trip.currency)} spent{summary.hasConversion ? ' (approx.)' : ''}
          </Text>
        </View>
      ) : null}
    </Card>
  );
}

export default function TripsPage({ navigation, route }: any) {
  const { c, data, archiveTrip, deleteTrip, duplicateTrip, reload } = useApp();
  const { cols } = useUI();
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('All');
  const [refreshing, setRefreshing] = useState(false);
  const [menuTrip, setMenuTrip] = useState<Trip | null>(null);
  const [menuNonce, setMenuNonce] = useState(0);
  const [notice, setNotice] = useState('');

  const openCreate = route.params?.openCreate;
  useEffect(() => {
    if (openCreate) {
      navigation.setParams({ openCreate: undefined });
      navigation.navigate('TripForm');
    }
  }, [openCreate]);

  const onRefresh = async () => {
    setRefreshing(true);
    try { await reload(); } finally { setRefreshing(false); }
  };

  const trips = data.trips || [];
  const today = todayISO();

  const byFilter = trips.filter((t) => {
    if (filter === 'Archived') return !!t.archived;
    if (t.archived) return false;
    if (filter === 'Upcoming') return t.endDate >= today;
    if (filter === 'Past') return t.endDate < today;
    return true;
  });
  const q = search.trim().toLowerCase();
  const visible = byFilter
    .filter((t) => !q || (t.name || '').toLowerCase().includes(q) || (t.destination || '').toLowerCase().includes(q) || (t.type || '').toLowerCase().includes(q))
    .sort((a, b) => {
      if (filter === 'Past') return b.startDate.localeCompare(a.startDate);
      return a.startDate.localeCompare(b.startDate);
    });

  const openMenu = (t: Trip) => {
    setMenuNonce((n) => n + 1);
    setMenuTrip(t);
  };

  const duplicate = (t: Trip) => {
    const newId = duplicateTrip(t.id);
    setMenuTrip(null);
    navigation.navigate('TripDetail', { id: newId });
  };

  const toggleArchive = (t: Trip) => {
    archiveTrip(t.id, !t.archived);
    setMenuTrip(null);
    setNotice(t.archived ? `"${t.name}" is active again.` : `"${t.name}" was archived. Find it under Archived.`);
  };

  const remove = (t: Trip) => {
    setMenuTrip(null);
    confirmAction('Delete trip', `Delete "${t.name}" with its itinerary, budget, packing list and group? This cannot be undone.`, 'Delete', () => {
      deleteTrip(t.id);
      setNotice(`"${t.name}" was deleted.`);
    });
  };

  const hasAnyTrips = trips.length > 0;
  const basis = cols === 1 ? '100%' : cols === 2 ? '46%' : '30%';

  const fab = (
    <Pressable
      onPress={() => navigation.navigate('TripForm')}
      accessibilityRole="button"
      accessibilityLabel="Create a new trip"
      style={({ pressed }) => ({ position: 'absolute', right: 18, bottom: 20, borderRadius: 30, opacity: pressed ? 0.85 : 1, shadowColor: '#000', shadowOpacity: 0.3, shadowRadius: 12, shadowOffset: { width: 0, height: 6 }, elevation: 10 })}
    >
      <BrandGradient colors={[c.primary, c.secondary, c.accent] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: 58, height: 58, borderRadius: 29, alignItems: 'center', justifyContent: 'center' }}>
        <Ionicons name="add" size={30} color="#FFFFFF" />
      </BrandGradient>
    </Pressable>
  );

  const sheet = (
    <Sheet
      key={`menu-${menuNonce}`}
      visible={!!menuTrip}
      onClose={() => setMenuTrip(null)}
      title={menuTrip ? menuTrip.name || 'Trip options' : 'Trip options'}
    >
      {menuTrip ? (
        <>
          <Btn title="Duplicate trip" icon="copy-outline" variant="secondary" onPress={() => duplicate(menuTrip)} />
          <Btn
            title={menuTrip.archived ? 'Unarchive trip' : 'Archive trip'}
            icon={menuTrip.archived ? 'arrow-up-circle-outline' : 'archive-outline'}
            variant="secondary"
            onPress={() => toggleArchive(menuTrip)}
          />
          <Btn title="Delete trip" icon="trash-outline" variant="danger" onPress={() => remove(menuTrip)} />
        </>
      ) : null}
    </Sheet>
  );

  return (
    <Screen overlay={<>{fab}{sheet}</>} onRefresh={onRefresh} refreshing={refreshing} padBottom={110}>
      <PageTitle
        title="My Trips"
        subtitle="Plan, track and manage every journey."
        right={<Btn title="New" icon="add" small onPress={() => navigation.navigate('TripForm')} />}
      />

      {notice ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, backgroundColor: c.card, borderWidth: 1, borderColor: c.border, borderRadius: 16, paddingHorizontal: 14, paddingVertical: 10 }}>
          <Ionicons name="checkmark-circle-outline" size={18} color={c.success} />
          <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>{notice}</Text>
          <IconBtn name="close" label="Dismiss message" size={44} onPress={() => setNotice('')} />
        </View>
      ) : null}

      <Field
        value={search}
        onChangeText={setSearch}
        placeholder="Search trips or destinations"
        autoCapitalize="none"
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
        {FILTERS.map((f) => (
          <Chip key={f} label={f} active={filter === f} onPress={() => setFilter(f)} />
        ))}
      </ScrollView>

      {!hasAnyTrips ? (
        <EmptyState
          imageUri={TRIPS_EMPTY_IMAGE}
          imageHeight={252}
          title="No trips yet"
          body="Create your first trip and Sync will help you shape the itinerary, budget and packing list."
          actionLabel="Create your first trip"
          onAction={() => navigation.navigate('TripForm')}
        />
      ) : visible.length === 0 ? (
        <EmptyState
          icon="search-outline"
          title="No trips here"
          body={q ? `Nothing matches "${search.trim()}" in ${filter.toLowerCase()}.` : filter === 'Archived' ? 'Trips you archive will show up here.' : `No ${filter.toLowerCase()} trips right now.`}
          actionLabel="Clear filters"
          onAction={() => { setSearch(''); setFilter('All'); }}
        />
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {visible.map((t) => (
            <View key={t.id} style={{ flexGrow: 1, flexBasis: basis }}>
              <TripCard trip={t} onOpen={(x) => navigation.navigate('TripDetail', { id: x.id })} onMenu={openMenu} />
            </View>
          ))}
        </View>
      )}
    </Screen>
  );
}
