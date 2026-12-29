// Budget Reports: cross-trip spending summary, charts by category, trip and month,
// multi-currency conversion, per-trip budget health, CSV copy and printable report.
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Clipboard from 'expo-clipboard';
import * as Print from 'expo-print';
import { BarChart, LineChart } from 'react-native-gifted-charts';
import { useApp } from '../contexts/AppContext';
import type { Expense, Trip } from '../data/types';
import { EXPENSE_COLORS } from '../data/seed';
import { convertCurrency, currencyName, formatMoney } from '../utils/format';
import { tripBudgetSummary } from '../utils/budget';
import CurrencyPicker from '../components/CurrencyPicker';
import { Screen, PageTitle, Card, Chip, Tag, Btn, Donut, ProgressBar, SectionHead, EmptyState, T, useUI } from '../components/ui';

const BAR_COLORS = ['#3585FF', '#875BFF', '#39D5FF', '#FF4FD8', '#B8FF3D', '#FFB23D', '#22C55E'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const VIEWS: { key: 'category' | 'trip' | 'month'; label: string; icon: string }[] = [
  { key: 'category', label: 'By category', icon: 'pie-chart-outline' },
  { key: 'trip', label: 'By trip', icon: 'bar-chart-outline' },
  { key: 'month', label: 'By month', icon: 'trending-up-outline' },
];

function compactNumber(n: number): string {
  const a = Math.abs(n);
  if (a >= 1e9) return `${(n / 1e9).toFixed(1)}B`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (a >= 1e3) return `${(n / 1e3).toFixed(1)}k`;
  return String(Math.round(n));
}

function shortTripName(name: string): string {
  const s = (name || 'Trip').trim();
  return s.length > 11 ? `${s.slice(0, 10)}...` : s;
}

function monthLabel(key: string): string {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  if (!y || !m || m < 1 || m > 12) return key;
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}

function escapeHtml(value: string): string {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export default function BudgetReportsPage({ navigation, route }: any) {
  const { c, data } = useApp();
  const { width, pad } = useUI();
  const trips = data.trips || [];
  const expensesAll = data.expenses || [];
  const requested = route?.params?.tripId ? String(route.params.tripId) : 'all';
  const [tripFilter, setTripFilter] = useState<string>(requested !== 'all' && trips.some((t) => t.id === requested) ? requested : 'all');
  const [displayCurrency, setDisplayCurrency] = useState<string>(data.prefs.currency || 'USD');
  const [view, setView] = useState<'category' | 'trip' | 'month'>('category');
  const [notice, setNotice] = useState('');
  const [noticeOk, setNoticeOk] = useState(true);

  useEffect(() => {
    if (requested && requested !== 'all' && trips.some((t) => t.id === requested)) setTripFilter(requested);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [requested]);

  const activeFilter = tripFilter !== 'all' && trips.some((t) => t.id === tripFilter) ? tripFilter : 'all';

  const tripById = useMemo(() => {
    const map: Record<string, Trip> = {};
    trips.forEach((t) => { map[t.id] = t; });
    return map;
  }, [trips]);

  const scopedTrips = useMemo(
    () => trips.filter((t) => activeFilter === 'all' || t.id === activeFilter),
    [trips, activeFilter],
  );

  const expenses = useMemo(
    () => expensesAll.filter((e) => activeFilter === 'all' || e.tripId === activeFilter),
    [expensesAll, activeFilter],
  );

  const conv = (e: Expense) => convertCurrency(e.amount, e.currency, displayCurrency);
  const totalSpent = expenses.reduce((sum, e) => sum + conv(e), 0);
  const totalBudget = scopedTrips.reduce((sum, t) => sum + (t.budget > 0 ? convertCurrency(t.budget, t.currency, displayCurrency) : 0), 0);
  const remaining = totalBudget - totalSpent;
  const usedPct = totalBudget > 0 ? totalSpent / totalBudget : 0;

  const categoryTotals: Record<string, number> = {};
  expenses.forEach((e) => {
    const key = e.category || 'Other';
    categoryTotals[key] = (categoryTotals[key] || 0) + conv(e);
  });
  const segments = Object.keys(categoryTotals)
    .filter((k) => categoryTotals[k] > 0)
    .sort((a, b) => categoryTotals[b] - categoryTotals[a])
    .map((k) => ({ label: k, value: categoryTotals[k], color: EXPENSE_COLORS[k] || c.textMuted }));

  const tripStats = scopedTrips
    .map((t) => {
      const summary = tripBudgetSummary(t, expensesAll);
      const spent = convertCurrency(summary.spent, t.currency, displayCurrency);
      const budget = convertCurrency(t.budget, t.currency, displayCurrency);
      return { trip: t, spent, budget, count: summary.list.length, hasConversion: summary.hasConversion };
    })
    .sort((a, b) => b.spent - a.spent);

  const monthTotals: Record<string, number> = {};
  expenses.forEach((e) => {
    const key = String(e.date || '').slice(0, 7);
    if (!/^\d{4}-\d{2}$/.test(key)) return;
    monthTotals[key] = (monthTotals[key] || 0) + conv(e);
  });
  const monthKeys = Object.keys(monthTotals).sort().slice(-12);

  const chartWidth = Math.max(220, Math.min(width - pad * 2 - 44, 700));
  const barCount = Math.max(1, tripStats.filter((s) => s.spent > 0).length);
  const barWidth = Math.max(12, Math.min(34, Math.floor(chartWidth / (barCount * 2.1))));
  const barSpacing = Math.max(10, Math.min(30, Math.floor(chartWidth / (barCount * 2.6))));

  const tripBars = tripStats
    .filter((s) => s.spent > 0)
    .map((s, i) => ({
      value: Math.round(s.spent * 100) / 100,
      label: shortTripName(s.trip.name),
      frontColor: BAR_COLORS[i % BAR_COLORS.length],
    }));

  const monthLine = monthKeys.map((k) => ({
    value: Math.round(monthTotals[k] * 100) / 100,
    label: monthLabel(k),
  }));
  const monthSpacing = Math.max(22, Math.min(56, Math.floor((chartWidth - 50) / Math.max(1, monthLine.length))));

  const recent = expenses
    .slice()
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.createdAt || 0) - (a.createdAt || 0))
    .slice(0, 15);

  const topCategory = segments[0];

  const buildCsv = () => {
    const header = ['Date', 'Trip', 'Category', 'Title', 'Original amount', 'Original currency', `Converted amount (${displayCurrency})`];
    const rows = expenses
      .slice()
      .sort((a, b) => (a.date || '').localeCompare(b.date || ''))
      .map((e) => [
        e.date || '',
        tripById[e.tripId]?.name || '',
        e.category || '',
        e.title || '',
        String(e.amount),
        e.currency || '',
        convertCurrency(e.amount, e.currency, displayCurrency).toFixed(2),
      ]);
    return [header, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
  };

  const copyCsv = async () => {
    try {
      await Clipboard.setStringAsync(buildCsv());
      setNoticeOk(true);
      setNotice(`CSV copied: ${expenses.length} ${expenses.length === 1 ? 'expense' : 'expenses'} ready to paste into a spreadsheet.`);
    } catch {
      setNoticeOk(false);
      setNotice('The report could not be copied right now. Please try again.');
    }
  };

  const printReport = async () => {
    try {
      const rangeLabel = activeFilter === 'all' ? 'All trips' : (tripById[activeFilter]?.name || 'Trip');
      const rowsHtml = expenses
        .slice()
        .sort((a, b) => (b.date || '').localeCompare(a.date || ''))
        .map((e) => `<tr><td>${escapeHtml(e.date || '')}</td><td>${escapeHtml(tripById[e.tripId]?.name || '')}</td><td>${escapeHtml(e.category || '')}</td><td>${escapeHtml(e.title || '')}</td><td style="text-align:right">${escapeHtml(formatMoney(e.amount, e.currency, 2))}</td><td style="text-align:right">${escapeHtml(formatMoney(convertCurrency(e.amount, e.currency, displayCurrency), displayCurrency, 2))}</td></tr>`)
        .join('');
      const catHtml = segments
        .map((s) => `<tr><td>${escapeHtml(s.label)}</td><td style="text-align:right">${escapeHtml(formatMoney(s.value, displayCurrency))}</td><td style="text-align:right">${totalSpent > 0 ? Math.round((s.value / totalSpent) * 100) : 0}%</td></tr>`)
        .join('');
      const html = `<!doctype html><html><head><meta charset="utf-8" /><style>
        body{font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#0a1230;padding:24px}
        h1{font-size:22px;margin:0 0 4px}h2{font-size:15px;margin:22px 0 8px}
        .sub{color:#556;font-size:12px;margin-bottom:14px}
        .tiles{display:flex;gap:10px;margin:12px 0}
        .tile{flex:1;border:1px solid #d5dcf0;border-radius:10px;padding:10px}
        .tile b{display:block;font-size:16px;margin-top:3px}
        table{width:100%;border-collapse:collapse;font-size:12px}
        th,td{border-bottom:1px solid #e3e8f5;padding:6px 4px;text-align:left}
        th{color:#556}
      </style></head><body>
        <h1>TripSync Budget Report</h1>
        <div class="sub">${escapeHtml(rangeLabel)} &middot; Totals in ${escapeHtml(displayCurrency)} (${escapeHtml(currencyName(displayCurrency))}) &middot; Generated ${escapeHtml(new Date().toLocaleDateString('en-US'))}</div>
        <div class="tiles">
          <div class="tile">Total spent<b>${escapeHtml(formatMoney(totalSpent, displayCurrency))}</b></div>
          <div class="tile">Total budget<b>${totalBudget > 0 ? escapeHtml(formatMoney(totalBudget, displayCurrency)) : 'Not set'}</b></div>
          <div class="tile">${remaining < 0 ? 'Over budget' : 'Remaining'}<b>${totalBudget > 0 ? escapeHtml(formatMoney(Math.abs(remaining), displayCurrency)) : '-'}</b></div>
        </div>
        <h2>Spending by category</h2>
        <table><tr><th>Category</th><th style="text-align:right">Amount</th><th style="text-align:right">Share</th></tr>${catHtml || '<tr><td colspan="3">No expenses yet</td></tr>'}</table>
        <h2>Expenses</h2>
        <table><tr><th>Date</th><th>Trip</th><th>Category</th><th>Title</th><th style="text-align:right">Original</th><th style="text-align:right">Converted</th></tr>${rowsHtml || '<tr><td colspan="6">No expenses yet</td></tr>'}</table>
        <p style="color:#667;font-size:11px;margin-top:16px">Currency conversions use stored reference rates and are approximate.</p>
      </body></html>`;
      await Print.printAsync({ html });
    } catch {
      setNoticeOk(false);
      setNotice('The print or PDF dialog could not open on this device. Try copying the CSV instead.');
    }
  };

  const openTripBudget = (tripId: string) => {
    if (tripById[tripId]) navigation.navigate('TripDetail', { id: tripId, tab: 'Budget' });
  };

  const tileBasis = width >= 760 ? '31%' : '47%';

  const summaryCards = (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 12 }}>
      <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
        <Card style={{ gap: 4 }}>
          <Text style={[T.tiny, { color: c.textMuted }]}>TOTAL SPENT</Text>
          <Text style={[T.h2, { color: c.text }]} numberOfLines={1}>{formatMoney(totalSpent, displayCurrency)}</Text>
          <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{expenses.length} {expenses.length === 1 ? 'expense' : 'expenses'}</Text>
        </Card>
      </View>
      <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
        <Card style={{ gap: 4 }}>
          <Text style={[T.tiny, { color: c.textMuted }]}>TOTAL BUDGET</Text>
          <Text style={[T.h2, { color: c.text }]} numberOfLines={1}>{totalBudget > 0 ? formatMoney(totalBudget, displayCurrency) : 'Not set'}</Text>
          <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>{scopedTrips.length} {scopedTrips.length === 1 ? 'trip' : 'trips'} in view</Text>
        </Card>
      </View>
      <View style={{ flexGrow: 1, flexBasis: tileBasis }}>
        <Card style={{ gap: 4 }}>
          <Text style={[T.tiny, { color: c.textMuted }]}>{totalBudget > 0 && remaining < 0 ? 'OVER BUDGET' : 'REMAINING'}</Text>
          <Text style={[T.h2, { color: totalBudget > 0 ? (remaining < 0 ? c.danger : c.success) : c.textSecondary }]} numberOfLines={1}>
            {totalBudget > 0 ? formatMoney(Math.abs(remaining), displayCurrency) : 'Not set'}
          </Text>
          <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>
            {totalBudget > 0 ? `${Math.round(usedPct * 100)}% of budget used` : 'Set a budget on a trip'}
          </Text>
        </Card>
      </View>
    </View>
  );

  const chartEmpty = (
    <Text style={[T.body, { color: c.textSecondary }]}>
      No expenses to chart yet. Open a trip, go to its Budget tab and add expenses; they will show up here instantly.
    </Text>
  );

  return (
    <Screen padBottom={48}>
      <PageTitle
        title="Budget Reports"
        subtitle="Spending across your trips, with charts and currency conversion."
        onBack={() => navigation.goBack()}
        right={<Tag label="LIVE TOTALS" color={c.accent} />}
      />

      {trips.length === 0 ? (
        <EmptyState
          icon="stats-chart-outline"
          title="No trips to report on yet"
          body="Create a trip and add your expenses in its Budget tab. Your spending charts appear here across every trip."
          actionLabel="Create a trip"
          onAction={() => navigation.navigate('TripForm')}
        />
      ) : (
        <>
          <Card style={{ gap: 14 }}>
            <CurrencyPicker label="Show all totals in" value={displayCurrency} onChange={(code) => { setDisplayCurrency(code); setNotice(''); }} />
            <Text style={[T.small, { color: c.textMuted }]}>
              Expenses in other currencies are converted with stored reference rates. Conversions are approximate.
            </Text>
            <View style={{ gap: 8 }}>
              <Text style={[T.label, { color: c.textSecondary }]}>Trips included</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
                <Chip label="All trips" active={activeFilter === 'all'} onPress={() => { setTripFilter('all'); setNotice(''); }} />
                {trips.map((t) => (
                  <Chip key={t.id} label={t.name || 'Untitled trip'} active={activeFilter === t.id} onPress={() => { setTripFilter(t.id); setNotice(''); }} />
                ))}
              </ScrollView>
            </View>
          </Card>

          {summaryCards}

          {totalBudget > 0 ? (
            <Card style={{ gap: 8 }}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name={remaining < 0 ? 'warning-outline' : 'checkmark-circle-outline'} size={18} color={remaining < 0 ? c.danger : c.success} />
                <Text style={[T.bold, { color: c.text, flex: 1 }]}>
                  {remaining < 0
                    ? `You are ${formatMoney(-remaining, displayCurrency)} over budget.`
                    : `You have ${formatMoney(remaining, displayCurrency)} left of your budget.`}
                </Text>
              </View>
              <ProgressBar value={usedPct} color={usedPct > 1 ? c.danger : usedPct > 0.85 ? c.warning : c.success} height={10} />
            </Card>
          ) : null}

          <View>
            <SectionHead title="Spending charts" subtitle="Switch how the same expenses are grouped." />
            <View style={{ gap: 12 }}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={{ alignItems: 'center', gap: 8, paddingRight: 4 }}>
                {VIEWS.map((v) => (
                  <Chip key={v.key} label={v.label} icon={v.icon} active={view === v.key} onPress={() => setView(v.key)} />
                ))}
              </ScrollView>

              <Card style={{ gap: 14 }}>
                {view === 'category' ? (
                  expenses.length === 0 || segments.length === 0 ? chartEmpty : (
                    <>
                      <Text style={[T.h3, { color: c.text }]}>Spending by category</Text>
                      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 20 }}>
                        <Donut
                          segments={segments}
                          centerTop={formatMoney(totalSpent, displayCurrency)}
                          centerBottom="total spent"
                          size={164}
                          thickness={18}
                        />
                        <View style={{ flex: 1, minWidth: 170, gap: 10 }}>
                          {segments.map((s) => (
                            <View key={s.label} style={{ gap: 4 }}>
                              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                                <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: s.color }} />
                                <Text style={[T.label, { color: c.textSecondary, flex: 1 }]} numberOfLines={1}>{s.label}</Text>
                                <Text style={[T.bold, { color: c.text }]}>{formatMoney(s.value, displayCurrency)}</Text>
                                <Text style={[T.small, { color: c.textMuted, width: 38, textAlign: 'right' }]}>{totalSpent > 0 ? Math.round((s.value / totalSpent) * 100) : 0}%</Text>
                              </View>
                              <ProgressBar value={totalSpent > 0 ? s.value / totalSpent : 0} color={s.color} height={5} />
                            </View>
                          ))}
                        </View>
                      </View>
                      {topCategory ? (
                        <Text style={[T.small, { color: c.textMuted }]}>
                          Biggest category: {topCategory.label} at {formatMoney(topCategory.value, displayCurrency)}
                          {totalSpent > 0 ? ` (${Math.round((topCategory.value / totalSpent) * 100)}% of spending).` : '.'}
                        </Text>
                      ) : null}
                    </>
                  )
                ) : null}

                {view === 'trip' ? (
                  expenses.length === 0 || tripBars.length === 0 ? chartEmpty : (
                    <>
                      <Text style={[T.h3, { color: c.text }]}>Spending by trip</Text>
                      <View style={{ width: chartWidth, alignSelf: 'center', overflow: 'hidden' }}>
                        <BarChart
                          data={tripBars}
                          width={chartWidth}
                          height={190}
                          barWidth={barWidth}
                          spacing={barSpacing}
                          initialSpacing={14}
                          endSpacing={14}
                          roundedTop
                          noOfSections={3}
                          yAxisThickness={0}
                          xAxisThickness={0}
                          rulesColor={c.divider}
                          yAxisTextStyle={{ color: c.textMuted, fontSize: 10 }}
                          xAxisLabelTextStyle={{ color: c.textMuted, fontSize: 9 }}
                          formatYLabel={(v: string) => compactNumber(Number(v))}
                          isAnimated={false}
                        />
                      </View>
                      <View style={{ gap: 8 }}>
                        {tripStats.filter((s) => s.spent > 0).map((s, i) => (
                          <View key={s.trip.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: BAR_COLORS[i % BAR_COLORS.length] }} />
                            <Text style={[T.label, { color: c.textSecondary, flex: 1 }]} numberOfLines={1}>{s.trip.name || 'Untitled trip'}</Text>
                            <Text style={[T.bold, { color: c.text }]}>{formatMoney(s.spent, displayCurrency)}</Text>
                          </View>
                        ))}
                      </View>
                    </>
                  )
                ) : null}

                {view === 'month' ? (
                  expenses.length === 0 || monthLine.length === 0 ? chartEmpty : (
                    <>
                      <Text style={[T.h3, { color: c.text }]}>Monthly spending trend</Text>
                      <View style={{ width: chartWidth, alignSelf: 'center', overflow: 'hidden' }}>
                        <LineChart
                          data={monthLine}
                          width={chartWidth - 8}
                          height={190}
                          color={c.accent}
                          thickness={3}
                          curved
                          areaChart
                          startFillColor={c.primary}
                          endFillColor={c.background}
                          startOpacity={0.35}
                          endOpacity={0.02}
                          dataPointsColor={c.primary}
                          dataPointsRadius={4}
                          spacing={monthSpacing}
                          initialSpacing={16}
                          endSpacing={16}
                          noOfSections={3}
                          yAxisThickness={0}
                          xAxisThickness={0}
                          rulesColor={c.divider}
                          yAxisTextStyle={{ color: c.textMuted, fontSize: 10 }}
                          xAxisLabelTextStyle={{ color: c.textMuted, fontSize: 9 }}
                          formatYLabel={(v: string) => compactNumber(Number(v))}
                          isAnimated={false}
                        />
                      </View>
                      <Text style={[T.small, { color: c.textMuted }]}>
                        {monthKeys.length} {monthKeys.length === 1 ? 'month' : 'months'} of expenses. Latest: {monthKeys.length > 0 ? `${monthLabel(monthKeys[monthKeys.length - 1])} - ${formatMoney(monthTotals[monthKeys[monthKeys.length - 1]], displayCurrency)}` : 'none'}.
                      </Text>
                    </>
                  )
                ) : null}
              </Card>
            </View>
          </View>

          <View>
            <SectionHead title="Trip budgets" subtitle="How each trip is tracking against its budget" />
            <Card style={{ paddingVertical: 4 }}>
              {tripStats.length === 0 ? (
                <Text style={[T.small, { color: c.textMuted, paddingVertical: 10 }]}>No trips in this view.</Text>
              ) : (
                tripStats.map((s, i) => {
                  const pct = s.budget > 0 ? s.spent / s.budget : 0;
                  const over = s.budget > 0 && s.spent > s.budget;
                  const barColor = over ? c.danger : pct > 0.85 ? c.warning : c.primary;
                  return (
                    <Pressable
                      key={s.trip.id}
                      onPress={() => openTripBudget(s.trip.id)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${s.trip.name || 'trip'} budget`}
                      style={({ pressed }) => ({ paddingVertical: 12, gap: 6, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider, opacity: pressed ? 0.75 : 1 })}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                        <Ionicons name="airplane-outline" size={16} color={c.primary} />
                        <Text style={[T.bold, { color: c.text, flex: 1 }]} numberOfLines={1}>{s.trip.name || 'Untitled trip'}</Text>
                        {s.trip.archived ? <Tag label="Archived" color={c.warning} /> : null}
                        {over ? <Tag label="Over budget" color={c.danger} /> : null}
                        <Ionicons name="chevron-forward" size={16} color={c.textMuted} />
                      </View>
                      <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>
                        {formatMoney(s.spent, displayCurrency)} spent{s.budget > 0 ? ` of ${formatMoney(s.budget, displayCurrency)}` : ' - no budget set'}
                        {s.count > 0 ? ` - ${s.count} ${s.count === 1 ? 'expense' : 'expenses'}` : ''}
                      </Text>
                      {s.budget > 0 ? (
                        <>
                          <ProgressBar value={pct} color={barColor} height={6} />
                          <Text style={[T.small, { color: over ? c.danger : c.textSecondary }]}>
                            {over
                              ? `${formatMoney(s.spent - s.budget, displayCurrency)} over budget`
                              : `${formatMoney(s.budget - s.spent, displayCurrency)} left (${Math.round(pct * 100)}% used)`}
                          </Text>
                        </>
                      ) : null}
                    </Pressable>
                  );
                })
              )}
            </Card>
          </View>

          <View>
            <SectionHead title="Export report" subtitle={activeFilter === 'all' ? 'All trips in the current currency' : 'The selected trip in the current currency'} />
            <Card style={{ gap: 10 }}>
              <View style={{ flexDirection: 'row', gap: 10 }}>
                <Btn title="Copy CSV" icon="copy-outline" variant="secondary" small disabled={expenses.length === 0} onPress={copyCsv} style={{ flex: 1 }} />
                <Btn title="Print / PDF" icon="print-outline" variant="secondary" small disabled={expenses.length === 0} onPress={printReport} style={{ flex: 1 }} />
              </View>
              {notice ? (
                <View style={{ flexDirection: 'row', alignItems: 'flex-start', gap: 8, backgroundColor: (noticeOk ? c.success : c.error) + '1A', borderWidth: 1, borderColor: (noticeOk ? c.success : c.error) + '55', borderRadius: 12, padding: 10 }}>
                  <Ionicons name={noticeOk ? 'checkmark-circle-outline' : 'alert-circle-outline'} size={16} color={noticeOk ? c.success : c.error} style={{ marginTop: 1 }} />
                  <Text style={[T.small, { color: c.textSecondary, flex: 1 }]}>{notice}</Text>
                </View>
              ) : (
                <Text style={[T.small, { color: c.textMuted }]}>
                  Copy a spreadsheet-ready CSV of every expense, or open a printable report to save as PDF.
                </Text>
              )}
            </Card>
          </View>

          <View>
            <SectionHead title="Recent expenses" subtitle={`Latest ${recent.length} of ${expenses.length} in this view`} />
            <Card style={{ paddingVertical: 4 }}>
              {recent.length === 0 ? (
                <Text style={[T.small, { color: c.textMuted, paddingVertical: 10 }]}>No expenses in this view yet.</Text>
              ) : (
                recent.map((e, i) => {
                  const trip = tripById[e.tripId];
                  const converted = convertCurrency(e.amount, e.currency, displayCurrency);
                  const showConverted = e.currency !== displayCurrency;
                  return (
                    <Pressable
                      key={e.id}
                      onPress={() => openTripBudget(e.tripId)}
                      accessibilityRole="button"
                      accessibilityLabel={`Open ${trip?.name || 'trip'} budget`}
                      style={({ pressed }) => ({ flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 10, borderTopWidth: i === 0 ? 0 : 1, borderTopColor: c.divider, opacity: pressed ? 0.75 : 1 })}
                    >
                      <View style={{ width: 8, height: 36, borderRadius: 4, backgroundColor: EXPENSE_COLORS[e.category] || c.textMuted }} />
                      <View style={{ flex: 1, minWidth: 0 }}>
                        <Text style={[T.bold, { color: c.text }]} numberOfLines={1}>{e.title || 'Expense'}</Text>
                        <Text style={[T.small, { color: c.textMuted }]} numberOfLines={1}>
                          {e.date || 'No date'} - {e.category || 'Other'}{trip ? ` - ${trip.name || 'Trip'}` : ''}
                        </Text>
                      </View>
                      <View style={{ alignItems: 'flex-end' }}>
                        <Text style={[T.bold, { color: c.text }]}>{formatMoney(showConverted ? converted : e.amount, showConverted ? displayCurrency : e.currency, 2)}</Text>
                        {showConverted ? <Text style={[T.small, { color: c.textMuted }]}>{formatMoney(e.amount, e.currency, 2)}</Text> : null}
                      </View>
                    </Pressable>
                  );
                })
              )}
            </Card>
          </View>

          <Text style={[T.small, { color: c.textMuted, textAlign: 'center' }]}>
            Currency conversions use stored reference rates and are approximate. Totals update as you add expenses.
          </Text>
        </>
      )}
    </Screen>
  );
}
