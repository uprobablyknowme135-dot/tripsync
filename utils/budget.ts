// Budget helpers. All spending is converted to the trip currency using fixed reference rates.
import type { Expense, Trip } from '../data/types';
import { convertCurrency } from './format';

export interface BudgetSummary {
  list: Expense[];
  spent: number;
  byCategory: Record<string, number>;
  hasConversion: boolean;
}

export function tripBudgetSummary(trip: Trip, expenses: Expense[]): BudgetSummary {
  const list = expenses.filter((e) => e.tripId === trip.id).sort((a, b) => b.createdAt - a.createdAt);
  const byCategory: Record<string, number> = {};
  let spent = 0;
  let hasConversion = false;
  for (const e of list) {
    if (e.currency !== trip.currency) hasConversion = true;
    const amt = convertCurrency(e.amount, e.currency, trip.currency);
    spent += amt;
    byCategory[e.category] = (byCategory[e.category] || 0) + amt;
  }
  return { list, spent, byCategory, hasConversion };
}
