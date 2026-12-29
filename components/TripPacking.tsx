// Packing tab: categorized checklist with progress, starter essentials and an AI hand-off.
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { PackingItem, Trip } from '../data/types';
import { PACKING_CATEGORIES, STARTER_PACKING } from '../data/seed';
import { Card, Chip, Field, IconBtn, ProgressBar, SectionHead, Btn, T } from './ui';

function PackingRow({ item, onToggle, onDelete }: { item: PackingItem; onToggle: (id: string) => void; onDelete: (item: PackingItem) => void }) {
  const { c } = useApp();
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <Pressable
        onPress={() => onToggle(item.id)}
        accessibilityRole="checkbox"
        accessibilityState={{ checked: !!item.packed }}
        accessibilityLabel={item.name || 'Item'}
        style={{ flex: 1, minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 10 }}
      >
        <Ionicons name={item.packed ? 'checkbox' : 'square-outline'} size={24} color={item.packed ? c.success : c.textMuted} />
        <Text style={[T.body, { color: item.packed ? c.textMuted : c.text, flex: 1, textDecorationLine: item.packed ? 'line-through' : 'none' }]}>
          {item.name || 'Item'}
        </Text>
      </Pressable>
      <IconBtn name="trash-outline" label={`Delete ${item.name || 'item'}`} size={44} color={c.danger} onPress={() => onDelete(item)} />
    </View>
  );
}

export default function TripPacking({ trip, onAskSync }: { trip: Trip; onAskSync: () => void }) {
  const { c, data, addPackingItem, addPackingItems, togglePacking, deletePackingItem } = useApp();
  const items = data.packing.filter((p) => p.tripId === trip.id);
  const packed = items.filter((p) => p.packed).length;
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Clothing');
  const [formError, setFormError] = useState('');
  const [notice, setNotice] = useState('');

  const add = () => {
    const n = name.trim();
    if (!n) {
      setFormError('Type an item name first.');
      setNotice('');
      return;
    }
    if (items.some((p) => (p.name || '').trim().toLowerCase() === n.toLowerCase())) {
      setFormError('That item is already on your list.');
      setNotice('');
      return;
    }
    addPackingItem(trip.id, n, category);
    setName('');
    setFormError('');
    setNotice(`Added "${n}" to ${category}.`);
  };

  const addStarter = () => {
    const existing = new Set(items.map((p) => (p.name || '').trim().toLowerCase()));
    const toAdd = STARTER_PACKING.filter((s) => !existing.has(s.name.toLowerCase()));
    if (toAdd.length === 0) {
      setFormError('');
      setNotice('All starter essentials are already on your list.');
      return;
    }
    addPackingItems(trip.id, toAdd);
    setFormError('');
    setNotice(`Added ${toAdd.length} starter ${toAdd.length === 1 ? 'item' : 'items'}.`);
  };

  const remove = (item: PackingItem) => {
    deletePackingItem(item.id);
  };

  const groups = PACKING_CATEGORIES
    .map((cat) => ({ category: cat, list: items.filter((p) => p.category === cat) }))
    .filter((g) => g.list.length > 0);
  const otherItems = items.filter((p) => !PACKING_CATEGORIES.includes(p.category));
  if (otherItems.length > 0) groups.push({ category: 'Other', list: otherItems });

  return (
    <View style={{ gap: 16 }}>
      <SectionHead title="Packing list" subtitle={`${items.length} ${items.length === 1 ? 'item' : 'items'} on this trip`} />

      <Card style={{ gap: 10 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10 }}>
          <Ionicons name="bag-check-outline" size={22} color={c.primary} />
          <Text style={[T.h3, { color: c.text, flex: 1 }]}>{packed} of {items.length} packed</Text>
          <Text style={[T.bold, { color: c.success }]}>{items.length > 0 ? Math.round((packed / items.length) * 100) : 0}%</Text>
        </View>
        <ProgressBar value={items.length > 0 ? packed / items.length : 0} color={c.success} height={10} />
        {items.length === 0 ? (
          <Text style={[T.small, { color: c.textMuted }]}>Your list is empty. Add items below, load the starter essentials, or ask Sync for ideas.</Text>
        ) : null}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text style={[T.h3, { color: c.text }]}>Add an item</Text>
        <Field
          value={name}
          onChangeText={(v) => { setName(v); if (formError) setFormError(''); }}
          placeholder="e.g. Rain jacket"
          error={formError}
          maxLength={60}
        />
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
          {PACKING_CATEGORIES.map((cat) => (
            <Chip key={cat} label={cat} active={category === cat} onPress={() => setCategory(cat)} />
          ))}
        </View>
        {notice ? <Text style={[T.small, { color: c.success }]}>{notice}</Text> : null}
        <Btn title="Add item" icon="add" small onPress={add} />
      </Card>

      <View style={{ gap: 10 }}>
        <Btn title="Add starter essentials" icon="list-outline" variant="secondary" small onPress={addStarter} />
        <Btn title="Ask Sync for packing ideas" icon="sparkles-outline" variant="secondary" small onPress={onAskSync} />
      </View>

      {groups.map((g) => (
        <Card key={g.category} style={{ gap: 2 }}>
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 4 }}>
            <Text style={[T.h3, { color: c.text, flex: 1 }]}>{g.category}</Text>
            <Text style={[T.small, { color: c.textMuted }]}>{g.list.filter((p) => p.packed).length}/{g.list.length} packed</Text>
          </View>
          {g.list.map((p) => (
            <PackingRow key={p.id} item={p} onToggle={togglePacking} onDelete={remove} />
          ))}
        </Card>
      ))}
    </View>
  );
}
