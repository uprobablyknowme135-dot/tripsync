// Searchable currency selector used by trips, expenses and profile settings.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import { CURRENCY_INFO, currencyName, formatMoney } from '../utils/format';
import { Chip, Field, T } from './ui';

const PREVIEW_COUNT = 16;

export default function CurrencyPicker({
  label = 'Currency', value, onChange,
}: {
  label?: string;
  value: string;
  onChange: (code: string) => void;
}) {
  const { c } = useApp();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const q = query.trim().toLowerCase();
  const list = CURRENCY_INFO.filter((x) => !q || x.code.toLowerCase().includes(q) || x.name.toLowerCase().includes(q));
  const shown = q || showAll ? list : list.slice(0, PREVIEW_COUNT);

  return (
    <View style={{ gap: 8 }}>
      {label ? <Text style={[T.label, { color: c.textSecondary }]}>{label}</Text> : null}
      <Pressable
        onPress={() => { setQuery(''); setShowAll(false); setOpen((v) => !v); }}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${value} ${currencyName(value)}`}
        accessibilityState={{ expanded: open }}
        style={({ pressed }) => ({
          minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: open ? c.primary : c.border,
          backgroundColor: c.backgroundSecondary, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', gap: 10, opacity: pressed ? 0.8 : 1,
        })}
      >
        <View style={{ minWidth: 46, height: 28, borderRadius: 8, paddingHorizontal: 6, alignItems: 'center', justifyContent: 'center', backgroundColor: c.primary + '1F', borderWidth: 1, borderColor: c.accent + '44' }}>
          <Text style={[T.tiny, { color: c.primary }]}>{value}</Text>
        </View>
        <Text style={[T.body, { color: c.text, flex: 1 }]} numberOfLines={1}>{currencyName(value)}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={18} color={c.textMuted} />
      </Pressable>

      {open ? (
        <View style={{ gap: 10, borderRadius: 16, borderWidth: 1, borderColor: c.border, backgroundColor: c.surface, padding: 12 }}>
          <Field value={query} onChangeText={setQuery} placeholder="Search by code or name, e.g. MWK or Kwacha" autoCapitalize="none" maxLength={40} />
          <Text style={[T.small, { color: c.textMuted }]}>
            {list.length} {list.length === 1 ? 'currency' : 'currencies'} - 1,000 {value} = {formatMoney(1000, value)}
          </Text>
          {list.length === 0 ? (
            <Text style={[T.small, { color: c.textSecondary }]}>No currency matches "{query.trim()}".</Text>
          ) : (
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
              {shown.map((cur) => (
                <Chip
                  key={cur.code}
                  label={cur.code}
                  active={value === cur.code}
                  onPress={() => { onChange(cur.code); setOpen(false); setQuery(''); }}
                />
              ))}
              {!q && !showAll && list.length > PREVIEW_COUNT ? (
                <Chip label={`Show all ${list.length}`} onPress={() => setShowAll(true)} />
              ) : null}
            </View>
          )}
          {shown.length > 0 && (value || q) ? (
            <Text style={[T.small, { color: c.textMuted }]}>
              {currencyName(value)}: {CURRENCY_INFO.find((x) => x.code === value)?.symbol || `${value} `} per US dollar reference rate {CURRENCY_INFO.find((x) => x.code === value)?.rate ?? 1}.
            </Text>
          ) : null}
        </View>
      ) : null}
    </View>
  );
}
