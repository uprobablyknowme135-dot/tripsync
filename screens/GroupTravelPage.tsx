// Group Travel hub: pick a trip, manage members and roles, handle invitations and see shared activity.
import React, { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Member } from '../data/types';
import { relativeTime } from '../utils/format';
import TripGroup from '../components/TripGroup';
import { Screen, PageTitle, Card, Chip, Tag, Btn, AvatarBadge, EmptyState, SectionHead, confirmAction, T } from '../components/ui';

function StatBox({ label, value, color }: { label: string; value: string; color: string }) {
  const { c } = useApp();
  return (
    <View style={{ flex: 1, minWidth: 84, padding: 12, borderRadius: 16, backgroundColor: color + '14', borderWidth: 1, borderColor: color + '3D', gap: 2 }}>
      <Text style={[T.num, { color: c.text, fontSize: 22, lineHeight: 26 }]}>{value}</Text>
      <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{label}</Text>
    </View>
  );
}

export default function GroupTravelPage({ navigation, route }: any) {
  const { c, data, acceptInvitation, removeMember } = useApp();
  const requested = route.params?.tripId ? String(route.params.tripId) : '';
  const [picked, setPicked] = useState(requested);
  const trips = data.trips.slice().sort((a, b) => Number(!!a.archived) - Number(!!b.archived) || a.startDate.localeCompare(b.startDate));
  const trip = trips.find((t) => t.id === picked) || trips.find((t) => t.id === requested) || trips[0];

  if (!trip) {
    return (
      <Screen>
        <PageTitle title="Group Travel" subtitle="Plan together with roles, invites and shared activity." onBack={() => navigation.goBack()} />
        <EmptyState
          icon="people-outline"
          title="No trips to share yet"
          body="Create a trip first, then invite people to plan it with you."
          actionLabel="Create a trip"
          onAction={() => navigation.navigate('TripForm')}
        />
      </Screen>
    );
  }

  const members = data.members.filter((m) => m.tripId === trip.id);
  const active = members.filter((m) => m.status === 'Active');
  const pending = members.filter((m) => m.status === 'Invited');
  const editors = active.filter((m) => m.role === 'Editor').length;
  const viewers = active.filter((m) => m.role === 'Viewer').length;
  const feed = data.activityLog.filter((l) => l.tripId === trip.id).slice().sort((a, b) => b.createdAt - a.createdAt).slice(0, 20);

  const decline = (m: Member) => {
    confirmAction('Decline invitation', `Remove the pending invite for ${m.name || m.email}?`, 'Decline', () => removeMember(m.id));
  };

  return (
    <Screen padBottom={48}>
      <PageTitle title="Group Travel" subtitle="Invite people, set roles and follow every change." onBack={() => navigation.goBack()} />

      <View style={{ gap: 8 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Trip</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
          {trips.map((t) => (
            <Chip
              key={t.id}
              label={t.archived ? `${t.name || 'Trip'} (archived)` : t.name || 'Untitled trip'}
              active={trip.id === t.id}
              onPress={() => setPicked(t.id)}
            />
          ))}
        </ScrollView>
      </View>

      <Card style={{ gap: 12, borderColor: c.accent + '44' }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 12 }}>
          <View style={{ width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center', backgroundColor: c.secondary + '26', borderWidth: 1, borderColor: c.accent + '55' }}>
            <Ionicons name="people-outline" size={24} color={c.accent} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.h3, { color: c.text }]} numberOfLines={1}>{trip.name || 'Untitled trip'}</Text>
            <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{trip.destination || 'No destination'}</Text>
          </View>
          <Btn title="Open trip" variant="secondary" small onPress={() => navigation.navigate('TripDetail', { id: trip.id, tab: 'Group' })} />
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          <StatBox label="Members" value={String(active.length)} color={c.accent} />
          <StatBox label="Pending" value={String(pending.length)} color={c.secondary} />
          <StatBox label="Editors" value={String(editors)} color={c.primary} />
          <StatBox label="Viewers" value={String(viewers)} color={c.success} />
        </View>
      </Card>

      {pending.length > 0 ? (
        <View>
          <SectionHead title="Pending invitations" subtitle="Invited travellers who have not joined yet" />
          <Card style={{ paddingVertical: 4 }}>
            {pending.map((m, i) => (
              <View key={m.id} style={{ paddingVertical: 10, gap: 8, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                  <AvatarBadge name={m.name || 'Traveler'} />
                  <View style={{ flex: 1, minWidth: 0 }}>
                    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                      <Text style={[T.bold, { color: c.text }]}>{m.name || 'Traveler'}</Text>
                      <Tag label={m.role} color={m.role === 'Editor' ? c.primary : c.textSecondary} />
                    </View>
                    <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{m.email || 'No email'}</Text>
                  </View>
                </View>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <Btn title="Mark joined" icon="checkmark" small onPress={() => acceptInvitation(m.id)} style={{ flex: 2 }} />
                  <Btn title="Decline" small variant="secondary" onPress={() => decline(m)} style={{ flex: 1 }} />
                </View>
              </View>
            ))}
          </Card>
        </View>
      ) : null}

      <TripGroup trip={trip} showHubLink={false} />

      <View>
        <SectionHead title="Shared activity" subtitle={`${feed.length} recent ${feed.length === 1 ? 'change' : 'changes'} on this trip`} />
        <Card style={{ paddingVertical: 6 }}>
          {feed.length === 0 ? (
            <Text style={[T.small, { color: c.textMuted, paddingVertical: 8 }]}>Changes to this trip will appear here as you and your group plan.</Text>
          ) : (
            feed.map((entry, i) => (
              <View key={entry.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 9, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
                <View style={{ width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center', backgroundColor: c.accent + '1A' }}>
                  <Ionicons name={(entry.icon || 'sparkles-outline') as any} size={18} color={c.primary} />
                </View>
                <View style={{ flex: 1, minWidth: 0 }}>
                  <Text style={[T.small, { color: c.text }]}>{entry.text || 'Activity'}</Text>
                  <Text style={[T.small, { color: c.textMuted }]}>{relativeTime(entry.createdAt)}</Text>
                </View>
              </View>
            ))
          )}
        </Card>
      </View>
    </Screen>
  );
}
