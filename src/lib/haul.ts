import { predict, RESTOCK_WINDOW_DAYS, type Prediction } from './predict';
import { retailer, retailerFor, type Retailer, type RetailerId } from './retailers';
import type { PantryItem } from './types';

const DAY = 24 * 60 * 60 * 1000;
/** Used when a receipt didn't give a price. */
const FALLBACK_PRICE = 3.5;

export type HaulRow = { item: PantryItem; p: Prediction };

export type SentHaul = {
  at: string;
  retailer: RetailerId;
  ids: string[];
  total: number;
  savings: number;
};

export type SavingsEntry = {
  at: string;
  kind: 'store' | 'waste';
  amount: number;
  /** "Eggs at Kroger instead of Target" */
  label: string;
  detail?: string;
};

export type Haul = {
  rows: HaulRow[];
  total: number;
  /** Where PanTree would send it, and what that saves. */
  retailer: Retailer;
  savings: number;
  /** "Milk and eggs run out Tue." */
  line: string;
};

const names = (list: string[]) =>
  list.length <= 2 ? list.join(' and ') : `${list.slice(0, -1).join(', ')} and ${list.at(-1)}`;

function day(d: Date, now: Date) {
  const n = Math.round((d.getTime() - now.getTime()) / DAY);
  if (n <= 0) return 'today';
  if (n === 1) return 'tomorrow';
  return d.toLocaleDateString('en-US', { weekday: 'short' });
}

/** Everything staged for the next shop, same rule as the cart. */
export function haulRows(pantry: PantryItem[], now = new Date()): HaulRow[] {
  return pantry
    .map((item) => ({ item, p: predict(item, now) }))
    .filter(({ item, p }) => item.haul === 'added' || (item.haul !== 'skipped' && p.daysLeft <= RESTOCK_WINDOW_DAYS))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
}

/**
 * The haul PanTree builds for you. Null when there's nothing to buy, or when
 * everything in it was already sent to a store.
 *
 * Mocked in this build: the store is picked from where you shop most (preferring
 * one you've connected), and the saving is a flat 10% estimate. A real build
 * compares prices from your receipts and Kroger's product API.
 */
export function buildHaul(
  pantry: PantryItem[],
  connected: RetailerId[],
  sent: SentHaul | undefined,
  now = new Date(),
): Haul | null {
  const rows = haulRows(pantry, now).filter(({ item }) => !sent?.ids.includes(item.id));
  if (rows.length === 0) return null;

  const total = rows.reduce((t, { item }) => t + (item.price ?? FALLBACK_PRICE), 0);

  const counts = new Map<RetailerId, number>();
  for (const { item } of rows) {
    const r = retailerFor(item.store ?? '').id;
    counts.set(r, (counts.get(r) ?? 0) + 1);
  }
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id);
  const pick = ranked.find((id) => connected.includes(id)) ?? ranked[0] ?? 'instacart';

  const soon = rows.filter(({ p }) => p.daysLeft <= rows[0].p.daysLeft + 1).slice(0, 2);
  const when = day(soon[0].p.runOut, now);
  // "Bananas have", "Milk has": a single name ending in s reads as plural.
  const plural = soon.length > 1 || /s$/i.test(soon[0].item.name);
  const line =
    soon[0].p.daysLeft < 0
      ? `${names(soon.map(({ item }) => item.name))} ${plural ? 'have' : 'has'} run out.`
      : `${names(soon.map(({ item }) => item.name))} ${plural ? 'run' : 'runs'} out ${when}.`;

  return {
    rows,
    total: Math.round(total * 100) / 100,
    retailer: retailer(pick),
    savings: Math.round(total * 0.1 * 100) / 100,
    line,
  };
}

export type Insight = { id: string; title: string; body: string; kind: 'pace' | 'rhythm' };

/** What Pantr (the assistant) noticed about your habits. At most two, most interesting first. */
export function insights(pantry: PantryItem[], now = new Date()): Insight[] {
  const out: Insight[] = [];
  for (const item of pantry) {
    const t = item.purchases.map((d) => new Date(d).getTime()).sort((a, b) => a - b);
    if (t.length < 4) continue;
    const gaps = t.slice(1).map((x, i) => Math.round((x - t[i]) / DAY));
    const last = gaps.at(-1)!;
    const before = Math.round(gaps.slice(0, -1).reduce((a, b) => a + b, 0) / (gaps.length - 1));
    if (last > 0 && last <= before * 0.75) {
      out.push({
        id: `pace-${item.id}`,
        kind: 'pace',
        title: `${item.name} ${item.name.endsWith('s') ? 'are' : 'is'} going faster lately.`,
        body: `Every ${last} days now, not ${before}. I moved the restock up.`,
      });
    }
  }
  const steady = pantry
    .filter((i) => i.purchases.length >= 3)
    .map((item) => ({ item, p: predict(item, now) }))
    .sort((a, b) => b.p.basedOn - a.p.basedOn);
  for (const { item, p } of steady) {
    if (out.some((o) => o.id.endsWith(item.id))) continue;
    out.push({
      id: `rhythm-${item.id}`,
      kind: 'rhythm',
      title: `You go through ${item.name} every ${p.intervalDays} days.`,
      body: `Learned from ${p.basedOn} buys. I’ll put it on the haul before it runs out.`,
    });
  }
  return out.slice(0, 2);
}

/** Savings in the current calendar month. */
export function monthSavings(entries: SavingsEntry[], now = new Date()) {
  const month = entries.filter((e) => {
    const d = new Date(e.at);
    return d.getMonth() === now.getMonth() && d.getFullYear() === now.getFullYear();
  });
  const store = month.filter((e) => e.kind === 'store').reduce((t, e) => t + e.amount, 0);
  const waste = month.filter((e) => e.kind === 'waste').reduce((t, e) => t + e.amount, 0);
  const all = entries.reduce((t, e) => t + e.amount, 0);
  return { entries: month, store, waste, total: store + waste, all };
}

/** "$4.10", or "$60" for whole amounts like goals. */
export const money = (n: number) => (Number.isInteger(n) ? `$${n}` : `$${n.toFixed(2)}`);

/**
 * Grocery spend in a calendar month, from receipts: each purchase in that month
 * at the item's last known price. `monthsAgo` 0 is this month.
 */
export function monthSpend(pantry: PantryItem[], monthsAgo = 0, now = new Date()) {
  const target = new Date(now.getFullYear(), now.getMonth() - monthsAgo, 1);
  let total = 0;
  for (const item of pantry) {
    for (const d of item.purchases) {
      const t = new Date(d);
      if (t.getMonth() === target.getMonth() && t.getFullYear() === target.getFullYear()) {
        total += item.price ?? FALLBACK_PRICE;
      }
    }
  }
  return Math.round(total * 100) / 100;
}

/** "On track" if spend is at or under the share of the budget the month has used so far. */
export function budgetStatus(spent: number, budget: number, now = new Date()) {
  const days = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const allowed = (budget * now.getDate()) / days;
  if (spent > budget) return 'over' as const;
  return spent <= allowed * 1.05 ? ('on-track' as const) : ('ahead' as const);
}
