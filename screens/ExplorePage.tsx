// Explore: searchable destination guide with saved places, real device location and a live map.
import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Image } from 'expo-image';
import * as Location from 'expo-location';
import { useApp } from '../contexts/AppContext';
import { DESTINATIONS, EXPLORE_CATEGORIES, destinationIcon } from '../data/destinations';
import type { Destination } from '../data/destinations';
import { distanceKm, formatDistance } from '../utils/format';
import { geocodeAddress } from '../utils/geocode';
import { askAssistant } from '../kits/ai_assistant';
import SnappMap from '../components/SnappMap';
import { Screen, PageTitle, Card, Field, Chip, Tag, IconBtn, Btn, EmptyState, SectionHead, Sheet, BrandGradient, useUI, T } from '../components/ui';

type Coords = { latitude: number; longitude: number };

function DestinationCard({ dest, saved, onOpen, onToggleSave }: { dest: Destination; saved: boolean; onOpen: (d: Destination) => void; onToggleSave: (id: string) => void }) {
  const { c } = useApp();
  return (
    <Card padded={false} onPress={() => onOpen(dest)} style={{ flex: 1 }}>
      <View style={{ height: 150 }}>
        {dest.image ? (
          <Image source={{ uri: dest.image }} contentFit="cover" style={{ width: '100%', height: 150 }} />
        ) : (
          <BrandGradient colors={[c.primary, c.secondary] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', height: 150, alignItems: 'center', justifyContent: 'center' }}>
            <Ionicons name={destinationIcon(dest.categories) as any} size={48} color="#FFFFFF" />
          </BrandGradient>
        )}
        <View style={{ position: 'absolute', top: 8, right: 8 }}>
          <IconBtn
            name={saved ? 'heart' : 'heart-outline'}
            label={saved ? `Remove ${dest.name} from saved` : `Save ${dest.name}`}
            color="#FFFFFF"
            bg={saved ? c.danger : 'rgba(3,7,18,0.55)'}
            onPress={() => onToggleSave(dest.id)}
          />
        </View>
      </View>
      <View style={{ padding: 14, gap: 6 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
          <Text style={[T.h3, { color: c.text, flex: 1 }]} numberOfLines={1}>{dest.name}</Text>
          <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{dest.country}</Text>
        </View>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
          {(dest.categories || []).slice(0, 3).map((cat) => (
            <Tag key={cat} label={cat} color={c.accent} />
          ))}
        </View>
        <Text style={[T.small, { color: c.textSecondary }]} numberOfLines={3}>{dest.description}</Text>
      </View>
    </Card>
  );
}

function DestSheet({
  visible, dest, onClose, saved, onToggleSave, onPlan, onAsk, userCoords, mode,
}: {
  visible: boolean;
  dest: Destination | null;
  onClose: () => void;
  saved: boolean;
  onToggleSave: (id: string) => void;
  onPlan: (d: Destination) => void;
  onAsk: (d: Destination) => void;
  userCoords: Coords | null;
  mode: 'dark' | 'light';
}) {
  const { c } = useApp();
  const [coords, setCoords] = useState<Coords | null>(dest ? { latitude: dest.latitude, longitude: dest.longitude } : null);
  const [geoState, setGeoState] = useState<'checking' | 'done' | 'failed'>(dest ? 'checking' : 'failed');

  useEffect(() => {
    let alive = true;
    if (!dest) return;
    setGeoState('checking');
    geocodeAddress(`${dest.name}, ${dest.country}`, { placeName: dest.name, language: 'en' })
      .then((pt) => {
        if (!alive) return;
        if (pt) {
          setCoords({ latitude: pt.latitude, longitude: pt.longitude });
          setGeoState('done');
        } else {
          setGeoState('failed');
        }
      })
      .catch(() => {
        if (alive) setGeoState('failed');
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dest?.id]);

  const km = dest && coords && userCoords ? distanceKm(userCoords, coords) : null;
  const markers: any[] = [];
  if (dest && coords) markers.push({ id: dest.id, latitude: coords.latitude, longitude: coords.longitude, color: c.primary, icon: 'location' });
  if (userCoords) markers.push({ id: 'me', latitude: userCoords.latitude, longitude: userCoords.longitude, color: c.accent });

  return (
    <Sheet visible={visible} onClose={onClose} title={dest ? dest.name : 'Destination'}>
      {dest ? (
        <>
          {dest.image ? (
            <Image source={{ uri: dest.image }} contentFit="cover" style={{ width: '100%', height: 170, borderRadius: 18 }} />
          ) : (
            <BrandGradient colors={[c.primary, c.secondary] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', height: 130, borderRadius: 18, alignItems: 'center', justifyContent: 'center' }}>
              <Ionicons name={destinationIcon(dest.categories) as any} size={50} color="#FFFFFF" />
            </BrandGradient>
          )}

          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
              <Ionicons name="location-outline" size={16} color={c.textMuted} />
              <Text style={[T.label, { color: c.textSecondary }]}>{dest.country}</Text>
            </View>
            {(dest.categories || []).map((cat) => (
              <Tag key={cat} label={cat} color={c.accent} />
            ))}
          </View>

          <Text style={[T.bold, { color: c.primary }]}>{dest.highlight}</Text>
          <Text style={[T.body, { color: c.textSecondary }]}>{dest.description}</Text>

          {coords ? (
            <View style={{ gap: 8 }}>
              <View style={{ height: 210, borderRadius: 18, overflow: 'hidden', borderWidth: 1, borderColor: c.border }}>
                <SnappMap
                  latitude={coords.latitude}
                  longitude={coords.longitude}
                  zoom={11}
                  markers={markers}
                  activeMarkerId={dest.id}
                  theme={mode}
                  interactive={false}
                  fitTo={userCoords && coords ? [userCoords, coords] : undefined}
                  style={{ width: '100%', height: 210 }}
                />
              </View>
              <Text style={[T.small, { color: c.textMuted }]}>
                {geoState === 'checking'
                  ? 'Locating on the map...'
                  : geoState === 'failed'
                    ? 'Showing city centre coordinates (approximate). Check exact addresses before booking.'
                    : 'Map position is approximate. Check exact addresses before booking.'}
                {km !== null ? ` About ${formatDistance(km)} from you.` : ''}
              </Text>
            </View>
          ) : null}

          <Btn title="Plan a trip here" icon="add-circle-outline" onPress={() => onPlan(dest)} />
          <Btn title="Ask Sync about this place" icon="sparkles-outline" variant="secondary" onPress={() => onAsk(dest)} />
          <Btn
            title={saved ? 'Saved - remove from saved' : 'Save destination'}
            icon={saved ? 'heart' : 'heart-outline'}
            variant="secondary"
            onPress={() => onToggleSave(dest.id)}
          />
        </>
      ) : null}
    </Sheet>
  );
}

export default function ExplorePage({ navigation }: any) {
  const { c, data, resolvedMode, toggleSavedDestination } = useApp();
  const { cols } = useUI();
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [coords, setCoords] = useState<Coords | null>(null);
  const [locState, setLocState] = useState<'idle' | 'loading' | 'granted' | 'denied' | 'error'>('idle');
  const [locMsg, setLocMsg] = useState('');
  const [selected, setSelected] = useState<Destination | null>(null);
  const [sheetNonce, setSheetNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    let sub: any = null;
    if (locState === 'granted') {
      Location.watchPositionAsync({ accuracy: Location.Accuracy.Balanced, distanceInterval: 500 }, (pos) => {
        if (alive) setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      })
        .then((s) => {
          if (alive) sub = s;
          else s.remove();
        })
        .catch(() => undefined);
    }
    return () => {
      alive = false;
      if (sub) sub.remove();
    };
  }, [locState]);

  const locateMe = async () => {
    setLocState('loading');
    setLocMsg('');
    try {
      const perm = await Location.requestForegroundPermissionsAsync();
      if (!perm.granted) {
        setLocState('denied');
        setLocMsg('Location permission is off. Turn it on for TripSync in your phone settings to see destinations near you and your position on the map.');
        return;
      }
      const pos = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      setCoords({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
      setLocState('granted');
    } catch (e) {
      setLocState('error');
      setLocMsg('We could not get your location right now. Check that location services are on and try again.');
    }
  };

  const savedIds = data.savedDestinations || [];
  const q = search.trim().toLowerCase();
  const filtered = DESTINATIONS.filter((d) => {
    const catOk = category === 'All' ? true : category === 'Saved' ? savedIds.includes(d.id) : (d.categories || []).includes(category);
    if (!catOk) return false;
    if (!q) return true;
    return (
      d.name.toLowerCase().includes(q) ||
      d.country.toLowerCase().includes(q) ||
      d.description.toLowerCase().includes(q) ||
      (d.categories || []).some((x) => x.toLowerCase().includes(q))
    );
  });

  const near = coords
    ? DESTINATIONS.map((d) => ({ d, km: distanceKm(coords, d) })).sort((a, b) => a.km - b.km).slice(0, 3)
    : [];

  const openDest = (d: Destination) => {
    setSheetNonce((n) => n + 1);
    setSelected(d);
  };

  const planTrip = (d: Destination) => {
    setSelected(null);
    navigation.navigate('TripForm', { prefillDestination: `${d.name}, ${d.country}` });
  };

  const askSync = (d: Destination) => {
    setSelected(null);
    askAssistant(`Help me plan a trip to ${d.name}, ${d.country}. Give me a short overview of what it is known for, the best areas to stay and three must-do experiences.`);
    navigation.navigate('AI', { openChat: true, nonce: Date.now() });
  };

  const savedForSheet = selected ? savedIds.includes(selected.id) : false;
  const basis = cols === 1 ? '100%' : cols === 2 ? '46%' : '30%';

  const overlay = (
    <DestSheet
      key={`dest-${sheetNonce}`}
      visible={!!selected}
      dest={selected}
      onClose={() => setSelected(null)}
      saved={savedForSheet}
      onToggleSave={toggleSavedDestination}
      onPlan={planTrip}
      onAsk={askSync}
      userCoords={coords}
      mode={resolvedMode}
    />
  );

  return (
    <Screen overlay={overlay} padBottom={100}>
      <PageTitle title="Explore" subtitle="Find your next destination and see it on the map." />

      <Field value={search} onChangeText={setSearch} placeholder="Search destinations, countries or vibes" autoCapitalize="none" />

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <View style={{ width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '1F' }}>
            <Ionicons name="navigate-outline" size={20} color={c.primary} />
          </View>
          <View style={{ flex: 1, minWidth: 0 }}>
            <Text style={[T.bold, { color: c.text }]}>Your location</Text>
            <Text style={[T.small, { color: c.textMuted }]}>
              {locState === 'granted' && coords
                ? `Found you near ${coords.latitude.toFixed(2)}, ${coords.longitude.toFixed(2)}`
                : locState === 'loading'
                  ? 'Finding your location...'
                  : 'See destinations near you and show yourself on the map.'}
            </Text>
          </View>
          {locState === 'loading' ? (
            <ActivityIndicator color={c.primary} />
          ) : (
            <Btn title={locState === 'granted' ? 'Refresh' : 'Use my location'} small variant="secondary" icon="locate-outline" onPress={locateMe} />
          )}
        </View>
        {locState === 'denied' || locState === 'error' ? (
          <View style={{ backgroundColor: c.warning + '1A', borderRadius: 12, padding: 10, borderWidth: 1, borderColor: c.warning + '55' }}>
            <Text style={[T.small, { color: c.textSecondary }]}>{locMsg}</Text>
          </View>
        ) : null}
      </Card>

      {coords && near.length > 0 ? (
        <View>
          <SectionHead title="Near you" subtitle="The closest places in the guide" />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'stretch', gap: 12, paddingRight: 4 }}>
            {near.map(({ d, km }) => (
              <Pressable key={d.id} onPress={() => openDest(d)} accessibilityRole="button" accessibilityLabel={`Open ${d.name}`} style={({ pressed }) => ({ width: 172, opacity: pressed ? 0.85 : 1 })}>
                <View style={{ borderRadius: 20, overflow: 'hidden', borderWidth: 1, borderColor: c.border, backgroundColor: c.card }}>
                  <View style={{ height: 86 }}>
                    {d.image ? (
                      <Image source={{ uri: d.image }} contentFit="cover" style={{ width: '100%', height: 86 }} />
                    ) : (
                      <BrandGradient colors={[c.primary, c.secondary] as any} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={{ width: '100%', height: 86, alignItems: 'center', justifyContent: 'center' }}>
                        <Ionicons name={destinationIcon(d.categories) as any} size={30} color="#FFFFFF" />
                      </BrandGradient>
                    )}
                  </View>
                  <View style={{ padding: 10, gap: 2 }}>
                    <Text style={[T.bold, { color: c.text }]} numberOfLines={1}>{d.name}</Text>
                    <Text style={[T.small, { color: c.textMuted }]}>{formatDistance(km)} away</Text>
                  </View>
                </View>
              </Pressable>
            ))}
          </ScrollView>
        </View>
      ) : null}

      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
        {EXPLORE_CATEGORIES.map((cat) => (
          <Chip key={cat} label={cat} active={category === cat} onPress={() => setCategory(cat)} />
        ))}
      </ScrollView>

      {filtered.length === 0 ? (
        category === 'Saved' && !q ? (
          <EmptyState icon="heart-outline" title="No saved destinations yet" body="Tap the heart on any place to keep it in your saved list." actionLabel="Show all places" onAction={() => setCategory('All')} />
        ) : (
          <EmptyState icon="search-outline" title="No places match" body="Try another name, country or category." actionLabel="Clear search" onAction={() => { setSearch(''); setCategory('All'); }} />
        )
      ) : (
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 14 }}>
          {filtered.map((d) => (
            <View key={d.id} style={{ flexGrow: 1, flexBasis: basis }}>
              <DestinationCard dest={d} saved={savedIds.includes(d.id)} onOpen={openDest} onToggleSave={toggleSavedDestination} />
            </View>
          ))}
        </View>
      )}

      <Text style={[T.small, { color: c.textMuted, textAlign: 'center' }]}>
        Destination notes are general background information, not live prices, opening hours or availability.
      </Text>
    </Screen>
  );
}
