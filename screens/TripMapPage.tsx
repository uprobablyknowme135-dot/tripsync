// Trip Map: geocodes the trip's itinerary stops and plots them on SnappMap with day routes.
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import { addDaysISO, formatDate, formatMoney } from '../utils/format';
import { geocodeAddress, type GeoPoint } from '../utils/geocode';
import SnappMap from '../components/SnappMap';
import { Screen, PageTitle, Card, Chip, Tag, Btn, EmptyState, SectionHead, useUI, T } from '../components/ui';

const DAY_COLORS = ['#39D5FF', '#875BFF', '#3585FF', '#FF4FD8', '#B8FF3D', '#FFB23D', '#22C55E'];
const PIN_ICONS: Record<string, string> = {
  Sightseeing: 'camera',
  Food: 'restaurant',
  Transport: 'train',
  Stay: 'bed',
  Activity: 'walk',
  Shopping: 'bag-handle',
  Other: 'location',
};
const geoCache = new Map<string, GeoPoint>();
const geoPending = new Map<string, Promise<GeoPoint | null>>();

function cachedGeocode(key: string, run: () => Promise<GeoPoint | null>): Promise<GeoPoint | null> {
  const hit = geoCache.get(key);
  if (hit) return Promise.resolve(hit);
  const pending = geoPending.get(key);
  if (pending) return pending;
  const task = run()
    .then((pt) => {
      if (pt) geoCache.set(key, pt);
      geoPending.delete(key);
      return pt;
    })
    .catch(() => {
      geoPending.delete(key);
      return null;
    });
  geoPending.set(key, task);
  return task;
}

function dayColor(day: number): string {
  return DAY_COLORS[(Math.max(1, day) - 1) % DAY_COLORS.length];
}

export default function TripMapPage({ navigation, route }: any) {
  const { c, data, resolvedMode } = useApp();
  const { width } = useUI();
  const trips = data.trips;
  const requested = route.params?.tripId ? String(route.params.tripId) : '';
  const [picked, setPicked] = useState(requested);
  const trip = trips.find((t) => t.id === picked) || trips.find((t) => t.id === requested) || trips[0];

  const activities = useMemo(
    () =>
      trip
        ? data.activities
          .filter((a) => a.tripId === trip.id && (a.location || '').trim())
          .slice()
          .sort((a, b) => a.day - b.day || a.order - b.order || (a.startTime || '').localeCompare(b.startTime || ''))
        : [],
    [data.activities, trip?.id],
  );
  const placesKey = `${trip?.id || ''}::${trip?.destination || ''}::${activities.map((a) => `${a.id}@${a.location}`).join('|')}`;

  const [points, setPoints] = useState<Record<string, GeoPoint>>({});
  const [loading, setLoading] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [dayFilter, setDayFilter] = useState<number | 'all'>('all');
  const [selected, setSelected] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    setPoints({});
    setSelected(null);
    setDayFilter('all');
    if (!trip || activities.length === 0) {
      setLoading(false);
      setAttempted(true);
      return () => { alive = false; };
    }
    setLoading(true);
    setAttempted(false);
    (async () => {
      const dest = (trip.destination || '').trim();
      let center: GeoPoint | null = null;
      if (dest) {
        center = await cachedGeocode(`dest::${dest.toLowerCase()}`, () => geocodeAddress(dest, { placeName: dest.split(',')[0].trim() }));
      }
      const found: Record<string, GeoPoint> = {};
      await Promise.all(
        activities.map(async (a) => {
          const loc = a.location.trim();
          const place = loc.split(',')[0].trim();
          const key = `stop::${loc.toLowerCase()}::${dest.toLowerCase()}`;
          let pt = await cachedGeocode(key, () => geocodeAddress(loc, center ? { near: center, withinKm: 150, placeName: place } : { placeName: place }));
          if (!pt) pt = await cachedGeocode(`stop2::${loc.toLowerCase()}`, () => geocodeAddress(loc));
          if (pt) found[a.id] = pt;
        }),
      );
      if (alive) {
        setPoints(found);
        setLoading(false);
        setAttempted(true);
      }
      return () => undefined;
    })();
    return () => { alive = false; };
  }, [placesKey]);

  if (!trip) {
    return (
      <Screen>
        <PageTitle title="Trip Map" subtitle="See every stop in your itinerary on the map." onBack={() => navigation.goBack()} />
        <EmptyState
          icon="map-outline"
          title="No trips yet"
          body="Create a trip and add activities with locations to see them on the map."
          actionLabel="Create a trip"
          onAction={() => navigation.navigate('TripForm')}
        />
      </Screen>
    );
  }

  const days = Array.from(new Set(activities.map((a) => a.day))).sort((a, b) => a - b);
  const mapped = activities.filter((a) => !!points[a.id]);
  const mappedDays = Array.from(new Set(mapped.map((a) => a.day))).sort((a, b) => a - b);
  const visibleActs = mapped.filter((a) => dayFilter === 'all' || a.day === dayFilter);
  const markers = visibleActs.map((a) => ({
    id: a.id,
    latitude: points[a.id].latitude,
    longitude: points[a.id].longitude,
    color: dayColor(a.day),
    icon: PIN_ICONS[a.category] || 'location',
  }));
  const lines: { id: string; coordinates: { latitude: number; longitude: number }[]; color: string; width: number }[] = [];
  mappedDays.forEach((d) => {
    if (dayFilter !== 'all' && d !== dayFilter) return;
    const coords = mapped
      .filter((a) => a.day === d)
      .map((a) => ({ latitude: points[a.id].latitude, longitude: points[a.id].longitude }));
    if (coords.length >= 2) lines.push({ id: `day-${d}`, coordinates: coords, color: dayColor(d), width: 4 });
  });
  const mapPoints = visibleActs.map((a) => ({ latitude: points[a.id].latitude, longitude: points[a.id].longitude }));
  const selectedAct = selected ? activities.find((a) => a.id === selected) || null : null;
  const selectedPoint = selectedAct ? points[selectedAct.id] : null;
  const unplaced = activities.filter((a) => !points[a.id]);
  const centerLat = mapPoints[0]?.latitude ?? 20;
  const centerLng = mapPoints[0]?.longitude ?? 0;
  const mapHeight = width >= 900 ? 520 : 380;

  return (
    <Screen padBottom={48}>
      <PageTitle title="Trip Map" subtitle={trip.name || 'Trip'} onBack={() => navigation.goBack()} />

      {trips.length > 1 ? (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
          {trips.map((t) => (
            <Chip key={t.id} label={t.name || 'Untitled trip'} active={trip.id === t.id} onPress={() => setPicked(t.id)} />
          ))}
        </ScrollView>
      ) : null}

      {loading ? (
        <Card style={{ alignItems: 'center', gap: 12, paddingVertical: 36 }}>
          <ActivityIndicator color={c.primary} size="large" />
          <Text style={[T.bold, { color: c.text }]}>Placing your stops on the map...</Text>
          <Text style={[T.small, { color: c.textMuted, textAlign: 'center' }]}>
            Looking up real coordinates for {activities.length} {activities.length === 1 ? 'place' : 'places'} in {trip.destination || 'this trip'}.
          </Text>
        </Card>
      ) : null}

      {!loading && activities.length === 0 ? (
        <EmptyState
          icon="map-outline"
          title="No places to map yet"
          body="Add activities with a location in the itinerary and they will appear here."
          actionLabel="Open itinerary"
          onAction={() => navigation.navigate('TripDetail', { id: trip.id, tab: 'Itinerary' })}
        />
      ) : null}

      {!loading && attempted && activities.length > 0 && mapped.length === 0 ? (
        <EmptyState
          icon="location-outline"
          title="No stops could be placed"
          body="The map could not find these places. Use a more specific location like a street address or landmark in the itinerary, then come back."
          actionLabel="Edit itinerary"
          onAction={() => navigation.navigate('TripDetail', { id: trip.id, tab: 'Itinerary' })}
        />
      ) : null}

      {!loading && mapped.length > 0 ? (
        <>
          {days.length > 1 ? (
            <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
              <Chip label="All days" active={dayFilter === 'all'} onPress={() => { setDayFilter('all'); setSelected(null); }} />
              {days.map((d) => (
                <Chip key={d} label={`Day ${d}`} active={dayFilter === d} onPress={() => { setDayFilter(d); setSelected(null); }} />
              ))}
            </ScrollView>
          ) : null}

          <View style={{ height: mapHeight, borderRadius: 22, overflow: 'hidden', borderWidth: 1, borderColor: c.accent + '44', backgroundColor: c.surface }}>
            <SnappMap
              latitude={centerLat}
              longitude={centerLng}
              zoom={12}
              markers={markers}
              lines={lines}
              fitTo={mapPoints.length >= 2 ? mapPoints : undefined}
              activeMarkerId={selected}
              onMarkerPress={(id) => setSelected(id)}
              theme={resolvedMode}
              interactive
              style={{ flex: 1 }}
            />
          </View>

          {selectedAct && selectedPoint ? (
            <Card style={{ gap: 8, borderColor: dayColor(selectedAct.day) + '66' }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
                <Tag label={`Day ${selectedAct.day}`} color={dayColor(selectedAct.day)} />
                {selectedAct.startTime ? <Text style={[T.label, { color: c.textSecondary }]}>{selectedAct.startTime}</Text> : null}
                <Tag label={selectedAct.category || 'Other'} color={c.accent} />
                {selectedAct.cost > 0 ? <Text style={[T.label, { color: c.textSecondary }]}>{formatMoney(selectedAct.cost, trip.currency)}</Text> : null}
              </View>
              <Text style={[T.h3, { color: c.text }]}>{selectedAct.title || 'Activity'}</Text>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                <Ionicons name="location-outline" size={15} color={c.primary} />
                <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>{selectedAct.location}</Text>
              </View>
              {selectedAct.description ? <Text style={[T.body, { color: c.textSecondary }]}>{selectedAct.description}</Text> : null}
              <Btn
                title="Open in itinerary"
                icon="calendar-outline"
                small
                onPress={() => navigation.navigate('TripDetail', { id: trip.id, tab: 'Itinerary', day: selectedAct.day })}
              />
            </Card>
          ) : (
            <Text style={[T.small, { color: c.textMuted, textAlign: 'center' }]}>Tap a pin to see the stop. Lines connect the stops in order for each day.</Text>
          )}

          <View>
            <SectionHead title="Map legend" subtitle={`${mapped.length} of ${activities.length} ${activities.length === 1 ? 'stop' : 'stops'} placed`} />
            <Card style={{ gap: 10 }}>
              {mappedDays.map((d) => {
                const count = mapped.filter((a) => a.day === d).length;
                return (
                  <View key={d} style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
                    <View style={{ width: 14, height: 14, borderRadius: 7, backgroundColor: dayColor(d), borderWidth: 2, borderColor: c.background }} />
                    <Text style={[T.bold, { color: c.text, flex: 1 }]}>Day {d} - {formatDate(addDaysISO(trip.startDate, d - 1), { year: false })}</Text>
                    <Text style={[T.small, { color: c.textMuted }]}>{count} {count === 1 ? 'stop' : 'stops'}</Text>
                  </View>
                );
              })}
            </Card>
          </View>

          {unplaced.length > 0 ? (
            <View>
              <SectionHead title="Not on the map yet" subtitle="Use a more specific place name or address in the itinerary" />
              <Card style={{ paddingVertical: 4 }}>
                {unplaced.map((a, i) => (
                  <View key={a.id} style={{ paddingVertical: 10, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider, gap: 2 }}>
                    <Text style={[T.bold, { color: c.text }]}>{a.title || 'Activity'}</Text>
                    <Text style={[T.small, { color: c.textMuted }]}>{a.location}</Text>
                  </View>
                ))}
              </Card>
            </View>
          ) : null}
        </>
      ) : null}
    </Screen>
  );
}
