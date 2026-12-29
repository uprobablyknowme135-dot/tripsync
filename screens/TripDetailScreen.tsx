// Trip workspace: overview, itinerary, budget, packing and group tabs.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Activity } from '../data/types';
import { TRIP_GRADIENTS } from '../data/seed';
import { formatDateRange, formatMoney, tripDays } from '../utils/format';
import { askAssistant } from '../kits/ai_assistant';
import { Screen, PageTitle, Card, Chip, Tag, Btn, DetailRow, IconBtn, T, confirmAction } from '../components/ui';
import { ActivitySheet, ExpenseSheet } from '../components/TripSheets';
import TripItinerary from '../components/TripItinerary';
import TripBudget from '../components/TripBudget';
import TripPacking from '../components/TripPacking';
import TripGroup from '../components/TripGroup';

const TABS = ['Overview', 'Itinerary', 'Budget', 'Packing', 'Group'];

export default function TripDetailScreen({ navigation, route }: any) {
  const { c, data, archiveTrip, deleteTrip, duplicateTrip } = useApp();
  const params = route.params || {};
  const tripId = String(params.id || '');
  const trip = data.trips.find((t) => t.id === tripId);
  const [tab, setTab] = useState<string>(TABS.includes(params.tab) ? params.tab : 'Overview');
  const [activitySheet, setActivitySheet] = useState<{ day: number; editing: Activity | null } | null>(null);
  const [activityNonce, setActivityNonce] = useState(0);
  const [expenseOpen, setExpenseOpen] = useState(false);
  const [expenseNonce, setExpenseNonce] = useState(0);

  useEffect(() => {
    if (params.tab && TABS.includes(params.tab)) setTab(params.tab);
  }, [params.tab]);

  if (!trip) {
    return (
      <Screen>
        <PageTitle title="Trip not found" onBack={() => navigation.goBack()} />
        <Card style={{ gap: 12 }}>
          <Text style={[T.body, { color: c.textSecondary }]}>This trip may have been deleted.</Text>
          <Btn title="Back to trips" onPress={() => navigation.goBack()} />
        </Card>
      </Screen>
    );
  }

  const days = Math.max(1, tripDays(trip.startDate, trip.endDate));
  const hash = trip.id.split('').reduce((s, ch) => s + ch.charCodeAt(0), 0);
  const grad = TRIP_GRADIENTS[hash % TRIP_GRADIENTS.length] || TRIP_GRADIENTS[0];

  const openAddActivity = (day: number) => {
    setActivityNonce((n) => n + 1);
    setActivitySheet({ day, editing: null });
  };
  const openEditActivity = (a: Activity) => {
    setActivityNonce((n) => n + 1);
    setActivitySheet({ day: a.day, editing: a });
  };
  const openAddExpense = () => {
    setExpenseNonce((n) => n + 1);
    setExpenseOpen(true);
  };
  const goMap = () => navigation.navigate('TripMap', { tripId: trip.id });
  const goReports = () => navigation.navigate('BudgetReports', { tripId: trip.id });
  const goGroup = () => navigation.navigate('GroupTravel', { tripId: trip.id });

  const askSync = () => {
    const prompt = `Give me packing suggestions for a ${days}-day ${trip.type || 'leisure'} trip to ${trip.destination} with ${trip.travellers} ${trip.travellers === 1 ? 'traveller' : 'travellers'}${trip.departure ? `, departing from ${trip.departure}` : ''}. Group the suggestions by category and keep them practical. I will add the items to my packing list myself.`;
    askAssistant(prompt);
    navigation.navigate('Tabs', { screen: 'AI', params: { openChat: true, nonce: Date.now() } });
  };

  const duplicate = () => {
    const newId = duplicateTrip(trip.id);
    navigation.replace('TripDetail', { id: newId, tab: 'Overview' });
  };
  const toggleArchive = () => archiveTrip(trip.id, !trip.archived);
  const remove = () => {
    confirmAction(
      'Delete trip',
      `Delete "${trip.name}" with its itinerary, budget, packing list and group? This cannot be undone.`,
      'Delete',
      () => {
        deleteTrip(trip.id);
        navigation.goBack();
      },
    );
  };

  const overview = (
    <View style={{ gap: 16 }}>
      {trip.archived ? (
        <Card style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 12 }}>
          <Ionicons name="archive-outline" size={20} color={c.warning} />
          <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>This trip is archived. Unarchive it to keep planning.</Text>
        </Card>
      ) : null}

      <Card style={{ padding: 0 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16, backgroundColor: grad[0] + '26' }}>
          <View style={{ width: 4, height: 40, borderRadius: 2, backgroundColor: grad[0] }} />
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.tiny, { color: c.textMuted }]}>TRIP AT A GLANCE</Text>
            <Text style={[T.h3, { color: c.text, marginTop: 2 }]} numberOfLines={1}>{formatDateRange(trip.startDate, trip.endDate)}</Text>
          </View>
          <Tag label={trip.archived ? 'Archived' : trip.type || 'Other'} color={trip.archived ? c.warning : c.accent} />
        </View>
        <View style={{ paddingHorizontal: 16, paddingVertical: 8 }}>
          <DetailRow icon="location-outline" label="Destination" value={trip.destination} />
          <DetailRow icon="airplane-outline" label="Departure" value={trip.departure || 'Not set'} />
          <DetailRow icon="calendar-outline" label="Length" value={`${days} ${days === 1 ? 'day' : 'days'}`} />
          <DetailRow icon="people-outline" label="Travellers" value={String(trip.travellers)} />
          <DetailRow icon="wallet-outline" label="Budget" value={trip.budget > 0 ? formatMoney(trip.budget, trip.currency) : 'Not set'} />
        </View>
      </Card>

      <View style={{ gap: 10 }}>
        <Btn title="Edit details" icon="create-outline" onPress={() => navigation.navigate('TripForm', { tripId: trip.id })} />
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Duplicate" icon="copy-outline" variant="secondary" small onPress={duplicate} style={{ flex: 1 }} />
          <Btn
            title={trip.archived ? 'Unarchive' : 'Archive'}
            icon={trip.archived ? 'arrow-up-circle-outline' : 'archive-outline'}
            variant="secondary"
            small
            onPress={toggleArchive}
            style={{ flex: 1 }}
          />
        </View>
        <Btn title="Delete trip" icon="trash-outline" variant="danger" small onPress={remove} />
      </View>

      {trip.description ? (
        <Card style={{ gap: 6 }}>
          <Text style={[T.h3, { color: c.text }]}>About this trip</Text>
          <Text style={[T.body, { color: c.textSecondary }]}>{trip.description}</Text>
        </Card>
      ) : null}

      <Card style={{ gap: 6 }}>
        <Text style={[T.h3, { color: c.text }]}>Notes</Text>
        <Text style={[T.body, { color: trip.notes ? c.textSecondary : c.textMuted }]}>
          {trip.notes || 'No notes yet. Add bookings, reminders or ideas from Edit details.'}
        </Text>
      </Card>

      <Card padded={false}>
        <Pressable onPress={goMap} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 16, opacity: pressed ? 0.8 : 1 })}>
          <Ionicons name="map-outline" size={20} color={c.primary} />
          <Text style={[T.bold, { color: c.text, flex: 1 }]}>Trip map</Text>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Pressable>
      </Card>
    </View>
  );

  const overlay = (
    <>
      <ActivitySheet
        key={`act-${activityNonce}`}
        visible={!!activitySheet}
        onClose={() => setActivitySheet(null)}
        trip={trip}
        dayCount={days}
        defaultDay={activitySheet?.day || 1}
        editing={activitySheet?.editing || null}
      />
      <ExpenseSheet key={`exp-${expenseNonce}`} visible={expenseOpen} onClose={() => setExpenseOpen(false)} trip={trip} />
    </>
  );

  return (
    <Screen overlay={overlay} padBottom={40}>
      <PageTitle
        title={trip.name || 'Trip'}
        subtitle={`${trip.destination} - ${formatDateRange(trip.startDate, trip.endDate)}`}
        onBack={() => navigation.goBack()}
        right={<IconBtn name="create-outline" label="Edit trip details" onPress={() => navigation.navigate('TripForm', { tripId: trip.id })} />}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
        {TABS.map((t) => (
          <Chip key={t} label={t} active={tab === t} onPress={() => setTab(t)} />
        ))}
      </ScrollView>

      {tab === 'Overview' ? overview : null}
      {tab === 'Itinerary' ? (
        <TripItinerary trip={trip} onAdd={openAddActivity} onEdit={openEditActivity} onMap={goMap} focusDay={Number(params.day) || 0} />
      ) : null}
      {tab === 'Budget' ? <TripBudget trip={trip} onAddExpense={openAddExpense} onReports={goReports} /> : null}
      {tab === 'Packing' ? <TripPacking trip={trip} onAskSync={askSync} /> : null}
      {tab === 'Group' ? <TripGroup trip={trip} onOpenGroup={goGroup} /> : null}
    </Screen>
  );
}
