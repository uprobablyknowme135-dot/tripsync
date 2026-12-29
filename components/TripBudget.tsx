// Budget tab: totals, category chart, expense history and multi-currency additions.
import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useApp } from '../contexts/AppContext';
import type { Expense, Trip } from '../data/types';
import { EXPENSE_COLORS } from '../data/seed';
import { convertCurrency, formatMoney } from '../utils/format';
import { tripBudgetSummary } from '../utils/budget';
import { Card, Donut, IconBtn, ProgressBar, SectionHead, Btn, confirmAction, T } from './ui';

function ExpenseRow({ expense, tripCurrency, onDelete }: { expense: Expense; tripCurrency: string; onDelete: (e: Expense) => void }) {
  const { c } = useApp();
  const converted = convertCurrency(expense.amount, expense.currency, tripCurrency);
  const showConverted = expense.currency !== tripCurrency;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 }}>
      <View style={{ width: 10, height: 34, borderRadius: 5, backgroundColor: EXPENSE_COLORS[expense.category] || c.textMuted }} />
      <View style={{ flex: 1, minWidth: 0 }}>
        <Text style={[T.bold, { color: c.text }]} numberOfLines={2}>{expense.title || 'Expense'}</Text>
        <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{expense.category} - {expense.date}</Text>
      </View>
      <View style={{ alignItems: 'flex-end' }}>
        <Text style={[T.bold, { color: c.text }]}>{formatMoney(expense.amount, expense.currency, 2)}</Text>
        {showConverted ? <Text style={[T.small, { color: c.textMuted }]}>approx. {formatMoney(converted, tripCurrency)}</Text> : null}
      </View>
      <IconBtn name="trash-outline" label={`Delete ${expense.title}`} size={44} color={c.danger} onPress={() => onDelete(expense)} />
    </View>
  );
}

export default function TripBudget({ trip, onAddExpense, onReports }: { trip: Trip; onAddExpense: () => void; onReports: () => void }) {
  const { c, data, deleteExpense } = useApp();
  const summary = tripBudgetSummary(trip, data.expenses);
  const { spent, byCategory, list, hasConversion } = summary;
  const budget = trip.budget;
  const remaining = budget - spent;
  const pct = budget > 0 ? spent / budget : 0;
  const barColor = pct > 1 ? c.danger : pct > 0.85 ? c.warning : c.success;
  const segments = Object.keys(byCategory)
    .filter((k) => byCategory[k] > 0)
    .map((k) => ({ label: k, value: byCategory[k], color: EXPENSE_COLORS[k] || c.textMuted }));

  const removeExpense = (e: Expense) => {
    confirmAction('Delete expense', `Remove "${e.title}" (${formatMoney(e.amount, e.currency, 2)})?`, 'Delete', () => deleteExpense(e.id));
  };

  return (
    <View style={{ gap: 16 }}>
      <SectionHead
        title="Budget"
        subtitle={`All totals in ${trip.currency}`}
        action={<Btn title="Add expense" icon="add" small onPress={onAddExpense} />}
      />

      <Card style={{ gap: 14 }}>
        <View style={{ flexDirection: 'row', gap: 10 }}>
          <View style={{ flex: 1 }}>
            <Text style={[T.tiny, { color: c.textMuted }]}>BUDGET</Text>
            <Text style={[T.h2, { color: c.text, marginTop: 2 }]} numberOfLines={1}>{budget > 0 ? formatMoney(budget, trip.currency) : 'Not set'}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[T.tiny, { color: c.textMuted }]}>SPENT</Text>
            <Text style={[T.h2, { color: c.primary, marginTop: 2 }]} numberOfLines={1}>{formatMoney(spent, trip.currency)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={[T.tiny, { color: c.textMuted }]}>{remaining < 0 ? 'OVER' : 'REMAINING'}</Text>
            <Text style={[T.h2, { color: remaining < 0 ? c.danger : c.success, marginTop: 2 }]} numberOfLines={1}>{formatMoney(Math.abs(remaining), trip.currency)}</Text>
          </View>
        </View>
        {budget > 0 ? (
          <>
            <ProgressBar value={pct} color={barColor} height={10} />
            <Text style={[T.small, { color: remaining < 0 ? c.danger : c.textSecondary }]}>
              {remaining < 0
                ? `You are ${formatMoney(-remaining, trip.currency)} over budget.`
                : `You have ${formatMoney(remaining, trip.currency)} left (${Math.round(pct * 100)}% used).`}
            </Text>
          </>
        ) : (
          <Text style={[T.small, { color: c.textMuted }]}>No budget set for this trip yet. Edit the trip details to add one.</Text>
        )}
        {hasConversion ? (
          <Text style={[T.small, { color: c.textMuted }]}>Some expenses use another currency and are converted with fixed reference rates (approximate).</Text>
        ) : null}
      </Card>

      <Card style={{ gap: 14 }}>
        <Text style={[T.h3, { color: c.text }]}>Spending by category</Text>
        {segments.length === 0 ? (
          <Text style={[T.body, { color: c.textSecondary }]}>No expenses yet. Add one to see where your money goes.</Text>
        ) : (
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 18 }}>
            <Donut segments={segments} centerTop={formatMoney(spent, trip.currency)} centerBottom="spent" />
            <View style={{ flex: 1, minWidth: 160, gap: 8 }}>
              {segments.map((s) => (
                <View key={s.label} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                  <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
                  <Text style={[T.label, { color: c.textSecondary, flex: 1 }]} numberOfLines={1}>{s.label}</Text>
                  <Text style={[T.label, { color: c.text }]}>{formatMoney(s.value, trip.currency)}</Text>
                  <Text style={[T.small, { color: c.textMuted, width: 40, textAlign: 'right' }]}>{spent > 0 ? Math.round((s.value / spent) * 100) : 0}%</Text>
                </View>
              ))}
            </View>
          </View>
        )}
      </Card>

      <Card style={{ gap: 4 }}>
        <Text style={[T.h3, { color: c.text, marginBottom: 4 }]}>Expense history</Text>
        {list.length === 0 ? (
          <Text style={[T.body, { color: c.textSecondary }]}>No expenses yet. Add your first one above.</Text>
        ) : (
          list.map((e, i) => (
            <View key={e.id} style={{ borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider }}>
              <ExpenseRow expense={e} tripCurrency={trip.currency} onDelete={removeExpense} />
            </View>
          ))
        )}
      </Card>

      <Card padded={false}>
        <Pressable onPress={onReports} accessibilityRole="button" style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, minHeight: 56, paddingHorizontal: 16, opacity: pressed ? 0.8 : 1 })}>
          <Ionicons name="stats-chart-outline" size={20} color={c.primary} />
          <Text style={[T.bold, { color: c.text, flex: 1 }]}>Budget reports and multi-currency tools</Text>
          <Ionicons name="chevron-forward" size={18} color={c.textMuted} />
        </Pressable>
      </Card>
    </View>
  );
}
