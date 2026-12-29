// Create or edit a trip. Opened as a modal from My Trips, Dashboard and Explore.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../contexts/AppContext';
import { formatDateRange, tripDays } from '../utils/format';
import CurrencyPicker from '../components/CurrencyPicker';
import { TRIP_TYPES } from '../data/seed';
import { Screen, PageTitle, Card, Field, Chip, Btn, T, useUI } from '../components/ui';

function validDate(s: string): boolean {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s.trim());
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const da = Number(m[3]);
  if (mo < 1 || mo > 12 || da < 1 || da > 31) return false;
  const d = new Date(y, mo - 1, da);
  return d.getFullYear() === y && d.getMonth() === mo - 1 && d.getDate() === da;
}

export default function TripFormScreen({ navigation, route }: any) {
  const { c, data, createTrip, updateTrip } = useApp();
  const { wide } = useUI();
  const params = route.params || {};
  const tripId: string | undefined = params.tripId;
  const trip = tripId ? data.trips.find((t) => t.id === tripId) : undefined;

  const [form, setForm] = useState({
    name: trip?.name || (params.prefillName ? String(params.prefillName) : ''),
    destination: trip?.destination || (params.prefillDestination ? String(params.prefillDestination) : ''),
    departure: trip?.departure || '',
    startDate: trip?.startDate || '',
    endDate: trip?.endDate || '',
    travellers: trip ? String(trip.travellers) : '1',
    type: trip?.type || 'City',
    budget: trip && trip.budget ? String(trip.budget) : '',
    currency: trip?.currency || data.prefs.currency || 'USD',
    description: trip?.description || '',
    notes: trip?.notes || '',
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const set = (key: keyof typeof form, value: string) => {
    setForm((f) => ({ ...f, [key]: value }));
    if (errors[key]) setErrors((e) => ({ ...e, [key]: '' }));
  };

  if (tripId && !trip) {
    return (
      <Screen>
        <PageTitle title="Trip not found" onBack={() => navigation.goBack()} />
        <Card>
          <Text style={[T.body, { color: c.textSecondary, marginBottom: 12 }]}>This trip no longer exists.</Text>
          <Btn title="Go back" onPress={() => navigation.goBack()} />
        </Card>
      </Screen>
    );
  }

  const start = form.startDate.trim();
  const end = form.endDate.trim();
  const startOk = validDate(start);
  const endOk = validDate(end);
  const days = startOk && endOk && end >= start ? tripDays(start, end) : 0;

  const save = () => {
    const errs: Record<string, string> = {};
    const name = form.name.trim();
    const destination = form.destination.trim();
    if (!name) errs.name = 'Give your trip a name.';
    if (!destination) errs.destination = 'Where are you going?';
    if (!start) errs.startDate = 'Add a start date.';
    else if (!startOk) errs.startDate = 'Use the format YYYY-MM-DD.';
    if (!end) errs.endDate = 'Add an end date.';
    else if (!endOk) errs.endDate = 'Use the format YYYY-MM-DD.';
    if (!errs.startDate && !errs.endDate && end < start) errs.endDate = 'The end date must be on or after the start date.';
    const travellersRaw = form.travellers.trim();
    const travellersNum = parseInt(travellersRaw, 10);
    if (!/^\d+$/.test(travellersRaw) || isNaN(travellersNum) || travellersNum < 1 || travellersNum > 50) {
      errs.travellers = 'Enter between 1 and 50 travellers.';
    }
    const budgetRaw = form.budget.trim();
    const budgetNum = budgetRaw === '' ? 0 : Number(budgetRaw.replace(',', '.'));
    if (budgetRaw !== '' && (isNaN(budgetNum) || !isFinite(budgetNum) || budgetNum < 0)) {
      errs.budget = 'Enter a budget of 0 or more, or leave it empty.';
    }
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields above, then save again.');
      return;
    }
    setFormError('');
    const payload = {
      name,
      destination,
      departure: form.departure.trim(),
      startDate: start,
      endDate: end,
      travellers: travellersNum,
      description: form.description.trim(),
      type: form.type,
      budget: budgetNum,
      currency: form.currency,
      notes: form.notes.trim(),
    };
    if (tripId && trip) {
      updateTrip(tripId, payload);
    } else {
      createTrip(payload);
    }
    navigation.goBack();
  };

  return (
    <Screen padBottom={40}>
      <PageTitle
        title={tripId ? 'Edit trip' : 'New trip'}
        subtitle={tripId ? 'Update the details and save.' : 'A few details is all it takes to get planning.'}
        onBack={() => navigation.goBack()}
      />

      <Card style={{ gap: 14 }}>
        <Field label="Trip name" value={form.name} onChangeText={(v) => set('name', v)} placeholder="e.g. Tokyo Lights & Ramen" error={errors.name} maxLength={60} />
        <Field label="Destination" value={form.destination} onChangeText={(v) => set('destination', v)} placeholder="City, Country" error={errors.destination} maxLength={80} />
        <Field label="Departure (optional)" value={form.departure} onChangeText={(v) => set('departure', v)} placeholder="Where you are leaving from" maxLength={80} />
      </Card>

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: wide ? 'row' : 'column', gap: 14 }}>
          <Field
            label="Start date"
            value={form.startDate}
            onChangeText={(v) => set('startDate', v)}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
            error={errors.startDate}
            style={{ flex: 1 }}
            maxLength={10}
          />
          <Field
            label="End date"
            value={form.endDate}
            onChangeText={(v) => set('endDate', v)}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            keyboardType="numbers-and-punctuation"
            error={errors.endDate}
            style={{ flex: 1 }}
            maxLength={10}
          />
        </View>
        <Text style={[T.small, { color: days > 0 ? c.success : c.textMuted }]}>
          {days > 0
            ? `Trip length: ${days} ${days === 1 ? 'day' : 'days'} (${Math.max(0, days - 1)} ${days - 1 === 1 ? 'night' : 'nights'})`
            : 'Use YYYY-MM-DD, for example 2026-07-14.'}
        </Text>
        {days > 0 ? <Text style={[T.small, { color: c.textMuted }]}>{formatDateRange(start, end)}</Text> : null}
        <Field
          label="Travellers"
          value={form.travellers}
          onChangeText={(v) => set('travellers', v)}
          placeholder="1"
          keyboardType="number-pad"
          error={errors.travellers}
          maxLength={2}
        />
      </Card>

      <Card style={{ gap: 10 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Trip type</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {TRIP_TYPES.map((t) => (
            <Chip key={t} label={t} active={form.type === t} onPress={() => set('type', t)} />
          ))}
        </View>
      </Card>

      <Card style={{ gap: 12 }}>
        <Field
          label="Budget (optional)"
          value={form.budget}
          onChangeText={(v) => set('budget', v)}
          placeholder="e.g. 2500"
          keyboardType="decimal-pad"
          error={errors.budget}
          hint="Leave empty if you have not set a budget yet."
          maxLength={12}
        />
        <CurrencyPicker label="Budget currency" value={form.currency} onChange={(code) => set('currency', code)} />
      </Card>

      <Card style={{ gap: 14 }}>
        <Field label="Description (optional)" value={form.description} onChangeText={(v) => set('description', v)} placeholder="What is this trip about?" multiline maxLength={400} />
        <Field label="Notes (optional)" value={form.notes} onChangeText={(v) => set('notes', v)} placeholder="Bookings, reminders, ideas" multiline maxLength={800} />
      </Card>

      <View style={{ gap: 10 }}>
        {formError ? (
          <View style={{ backgroundColor: c.error + '1F', borderWidth: 1, borderColor: c.error + '55', borderRadius: 14, padding: 12 }}>
            <Text style={[T.small, { color: c.error }]}>{formError}</Text>
          </View>
        ) : null}
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <Btn title="Cancel" variant="secondary" onPress={() => navigation.goBack()} style={{ flex: 1 }} />
          <Btn title={tripId ? 'Save changes' : 'Create trip'} icon="checkmark" onPress={save} style={{ flex: 2 }} />
        </View>
      </View>
    </Screen>
  );
}
