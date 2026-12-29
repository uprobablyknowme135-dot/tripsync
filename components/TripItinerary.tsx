// Itinerary tab: daily schedule with add, edit, delete and reorder.
import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Activity, Trip } from '../data/types';
import { addDaysISO, formatDate, formatMoney, tripDays } from '../utils/format';
import { Card, Chip, IconBtn, Tag, Btn, SectionHead, confirmAction, T } from './ui';

function ActivityRow({
  activity, index, total, currency, onEdit, onMove, onDelete,
}: {
  activity: Activity;
  index: number;
  total: number;
  currency: string;
  onEdit: (a: Activity) => void;
  onMove: (id: string, dir: -1 | 1) => void;
  onDelete: (a: Activity) => void;
}) {
  const { c } = useApp();
  const a = activity;
  return (
    <Card style={{ gap: 8 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 10, height: 28, borderRadius: 999, backgroundColor: c.primary + '1F' }}>
          <Ionicons name="time-outline" size={14} color={c.primary} />
          <Text style={[T.label, { color: c.primary }]}>{a.startTime || 'Any time'}</Text>
        </View>
        <Tag label={a.category || 'Other'} color={c.accent} />
        {a.cost > 0 ? <Text style={[T.label, { color: c.textSecondary }]}>{formatMoney(a.cost, currency)}</Text> : null}
      </View>
      <Text style={[T.h3, { color: c.text }]}>{a.title || 'Untitled activity'}</Text>
      {a.location ? (
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Ionicons name="location-outline" size={15} color={c.textMuted} />
          <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>{a.location}</Text>
        </View>
      ) : null}
      {a.description ? <Text style={[T.body, { color: c.textSecondary }]}>{a.description}</Text> : null}
      {a.notes ? <Text style={[T.small, { color: c.textMuted }]}>Notes: {a.notes}</Text> : null}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 4 }}>
        <IconBtn name="arrow-up" label="Move earlier" size={44} disabled={index === 0} onPress={() => onMove(a.id, -1)} />
        <IconBtn name="arrow-down" label="Move later" size={44} disabled={index === total - 1} onPress={() => onMove(a.id, 1)} />
        <View style={{ flex: 1 }} />
        <IconBtn name="create-outline" label="Edit activity" size={44} onPress={() => onEdit(a)} />
        <IconBtn name="trash-outline" label="Delete activity" size={44} color={c.danger} onPress={() => onDelete(a)} />
      </View>
    </Card>
  );
}

export default function TripItinerary({
  trip, onAdd, onEdit, onMap, focusDay,
}: {
  trip: Trip;
  onAdd: (day: number) => void;
  onEdit: (a: Activity) => void;
  onMap: () => void;
  focusDay?: number;
}) {
  const { c, data, deleteActivity, moveActivity } = useApp();
  const dayCount = Math.max(1, tripDays(trip.startDate, trip.endDate));
  const [day, setDay] = useState(() => Math.min(Math.max(1, focusDay || 1), dayCount));
  useEffect(() => {
    if (focusDay && focusDay >= 1) setDay(Math.min(focusDay, dayCount));
  }, [focusDay, dayCount]);
  const activeDay = Math.min(day, dayCount);
  const list = data.activities
    .filter((a) => a.tripId === trip.id && a.day === activeDay)
    .sort((a, b) => a.order - b.order);
  const dayDate = addDaysISO(trip.startDate, activeDay - 1);
  const totalActivities = data.activities.filter((a) => a.tripId === trip.id).length;

  const remove = (a: Activity) => {
    confirmAction('Delete activity', `Remove "${a.title}" from day ${a.day}?`, 'Delete', () => deleteActivity(a.id));
  };

  return (
    <View style={{ gap: 16 }}>
      <SectionHead
        title="Itinerary"
        subtitle={`${totalActivities} ${totalActivities === 1 ? 'activity' : 'activities'} planned across ${dayCount} ${dayCount === 1 ? 'day' : 'days'}`}
        action={<Btn title="Add" icon="add" small onPress={() => onAdd(activeDay)} />}
      />

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
        {Array.from({ length: dayCount }).map((_, i) => i + 1).map((n) => (
          <Chip key={n} label={`Day ${n}`} active={activeDay === n} onPress={() => setDay(n)} />
        ))}
      </ScrollView>

      <Text style={[T.label, { color: c.textMuted }]}>
        {formatDate(dayDate, { weekday: true, month: 'short' })} - {list.length} planned
      </Text>

      {list.length === 0 ? (
        <Card style={{ alignItems: 'center', gap: 10, paddingVertical: 24 }}>
          <Ionicons name="calendar-outline" size={30} color={c.primary} />
          <Text style={[T.h3, { color: c.text, textAlign: 'center' }]}>Nothing planned for this day yet</Text>
          <Text style={[T.small, { color: c.textSecondary, textAlign: 'center' }]}>Add sights, meals and transport to build the day.</Text>
          <Btn title="Add an activity" icon="add" small onPress={() => onAdd(activeDay)} style={{ marginTop: 4 }} />
        </Card>
      ) : (
        <View style={{ gap: 12 }}>
          {list.map((a, i) => (
            <ActivityRow
              key={a.id}
              activity={a}
              index={i}
              total={list.length}
              currency={trip.currency}
              onEdit={onEdit}
              onMove={moveActivity}
              onDelete={remove}
            />
          ))}
        </View>
      )}

      <Card padded={false}>
        <Pressable onPress={onMap} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 16, opacity: pressed ? 0.8 : 1 })}>
          <Ionicons name="map-outline" size={20} color={c.primary} />
          <Text style={[T.bold, { color: c.text, flex: 1 }]}>View the trip on a map</Text>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Pressable>
      </Card>
    </View>
  );
}
