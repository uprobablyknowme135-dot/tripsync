// Slide-up forms for adding and editing itinerary activities and expenses.
import React, { useState } from 'react';
import { Text, View } from 'react-native';
import { useApp } from '../contexts/AppContext';
import type { Activity, Trip } from '../data/types';
import { ACTIVITY_CATEGORIES, EXPENSE_CATEGORIES } from '../data/seed';
import { addDaysISO, todayISO } from '../utils/format';
import CurrencyPicker from './CurrencyPicker';
import { Sheet, Field, Chip, Btn, T } from './ui';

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

export function ActivitySheet({
  visible, onClose, trip, dayCount, defaultDay, editing,
}: {
  visible: boolean;
  onClose: () => void;
  trip: Trip;
  dayCount: number;
  defaultDay: number;
  editing: Activity | null;
}) {
  const { c, addActivity, updateActivity } = useApp();
  const maxDay = Math.max(1, dayCount);
  const [day, setDay] = useState(Math.min(Math.max(1, editing?.day || defaultDay || 1), maxDay));
  const [title, setTitle] = useState(editing?.title || '');
  const [startTime, setStartTime] = useState(editing?.startTime || '');
  const [location, setLocation] = useState(editing?.location || '');
  const [category, setCategory] = useState(editing?.category || 'Sightseeing');
  const [cost, setCost] = useState(editing && editing.cost ? String(editing.cost) : '');
  const [description, setDescription] = useState(editing?.description || '');
  const [notes, setNotes] = useState(editing?.notes || '');
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const save = () => {
    const errs: Record<string, string> = {};
    const t = title.trim();
    const time = startTime.trim();
    if (!t) errs.title = 'Give this activity a name.';
    if (time && !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) errs.startTime = 'Use 24-hour time like 09:30.';
    const costNum = cost.trim() === '' ? 0 : Number(cost.trim().replace(',', '.'));
    if (isNaN(costNum) || !isFinite(costNum) || costNum < 0) errs.cost = 'Enter 0 or more.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields above.');
      return;
    }
    setFormError('');
    const payload = {
      day,
      date: addDaysISO(trip.startDate, day - 1),
      startTime: time,
      title: t,
      location: location.trim(),
      description: description.trim(),
      notes: notes.trim(),
      category,
      cost: costNum,
    };
    if (editing) updateActivity(editing.id, payload);
    else addActivity(trip.id, payload);
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title={editing ? 'Edit activity' : 'Add activity'}>
      <Field label="Activity name" value={title} onChangeText={(v) => { setTitle(v); if (errors.title) setErrors((e) => ({ ...e, title: '' })); }} placeholder="e.g. Sunset at the viewpoint" error={errors.title} maxLength={80} />
      <View style={{ gap: 8 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Day</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {Array.from({ length: maxDay }).map((_, i) => i + 1).map((n) => (
            <Chip key={n} label={`Day ${n}`} active={day === n} onPress={() => setDay(n)} />
          ))}
        </View>
      </View>
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field
          label="Start time (optional)"
          value={startTime}
          onChangeText={(v) => { setStartTime(v); if (errors.startTime) setErrors((e) => ({ ...e, startTime: '' })); }}
          placeholder="09:30"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
          error={errors.startTime}
          style={{ flex: 1 }}
          maxLength={5}
        />
        <Field
          label={`Cost (${trip.currency})`}
          value={cost}
          onChangeText={(v) => { setCost(v); if (errors.cost) setErrors((e) => ({ ...e, cost: '' })); }}
          placeholder="0"
          keyboardType="decimal-pad"
          error={errors.cost}
          style={{ flex: 1 }}
          maxLength={10}
        />
      </View>
      <Field label="Location (optional)" value={location} onChangeText={setLocation} placeholder="Place or address" maxLength={120} />
      <View style={{ gap: 8 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {ACTIVITY_CATEGORIES.map((cat) => (
            <Chip key={cat} label={cat} active={category === cat} onPress={() => setCategory(cat)} />
          ))}
        </View>
      </View>
      <Field label="Description (optional)" value={description} onChangeText={setDescription} placeholder="What happens here?" multiline maxLength={400} />
      <Field label="Notes (optional)" value={notes} onChangeText={setNotes} placeholder="Tickets, tips, meeting point" multiline maxLength={400} />
      {formError ? <Text style={[T.small, { color: c.error }]}>{formError}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
        <Btn title={editing ? 'Save activity' : 'Add to itinerary'} onPress={save} style={{ flex: 2 }} />
      </View>
    </Sheet>
  );
}

export function ExpenseSheet({ visible, onClose, trip }: { visible: boolean; onClose: () => void; trip: Trip }) {
  const { c, addExpense } = useApp();
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [currency, setCurrency] = useState(trip.currency || 'USD');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(todayISO());
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState('');

  const save = () => {
    const errs: Record<string, string> = {};
    const t = title.trim();
    const amountNum = Number(amount.trim().replace(',', '.'));
    const d = date.trim();
    if (!t) errs.title = 'Give this expense a name.';
    if (amount.trim() === '' || isNaN(amountNum) || !isFinite(amountNum) || amountNum <= 0) errs.amount = 'Enter an amount above 0.';
    if (!validDate(d)) errs.date = 'Use the format YYYY-MM-DD.';
    setErrors(errs);
    if (Object.keys(errs).length > 0) {
      setFormError('Please fix the highlighted fields above.');
      return;
    }
    setFormError('');
    addExpense(trip.id, { title: t, category, amount: amountNum, currency, date: d });
    onClose();
  };

  return (
    <Sheet visible={visible} onClose={onClose} title="Add expense">
      <Field label="Expense name" value={title} onChangeText={(v) => { setTitle(v); if (errors.title) setErrors((e) => ({ ...e, title: '' })); }} placeholder="e.g. Hotel deposit" error={errors.title} maxLength={80} />
      <View style={{ flexDirection: 'row', gap: 12 }}>
        <Field
          label="Amount"
          value={amount}
          onChangeText={(v) => { setAmount(v); if (errors.amount) setErrors((e) => ({ ...e, amount: '' })); }}
          placeholder="0.00"
          keyboardType="decimal-pad"
          error={errors.amount}
          style={{ flex: 1 }}
          maxLength={12}
        />
        <Field
          label="Date"
          value={date}
          onChangeText={(v) => { setDate(v); if (errors.date) setErrors((e) => ({ ...e, date: '' })); }}
          placeholder="YYYY-MM-DD"
          autoCapitalize="none"
          keyboardType="numbers-and-punctuation"
          error={errors.date}
          style={{ flex: 1 }}
          maxLength={10}
        />
      </View>
      <CurrencyPicker label="Currency" value={currency} onChange={setCurrency} />
      <View style={{ gap: 8 }}>
        <Text style={[T.label, { color: c.textSecondary }]}>Category</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {EXPENSE_CATEGORIES.map((cat) => (
            <Chip key={cat} label={cat} active={category === cat} onPress={() => setCategory(cat)} />
          ))}
        </View>
      </View>
      {currency !== trip.currency ? (
        <Text style={[T.small, { color: c.textMuted }]}>Totals convert this amount to {trip.currency} using fixed reference rates (approximate).</Text>
      ) : null}
      {formError ? <Text style={[T.small, { color: c.error }]}>{formError}</Text> : null}
      <View style={{ flexDirection: 'row', gap: 10 }}>
        <Btn title="Cancel" variant="secondary" onPress={onClose} style={{ flex: 1 }} />
        <Btn title="Save expense" icon="checkmark" onPress={save} style={{ flex: 2 }} />
      </View>
    </Sheet>
  );
}
