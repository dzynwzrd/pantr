import type { PantryItem } from './types';

const DAY = 24 * 60 * 60 * 1000;

export type Prediction = {
  /** Days between purchases: learned from history, or the AI's estimate. */
  intervalDays: number;
  /** When it's expected to run out. */
  runOut: Date;
  daysLeft: number;
  source: 'learned' | 'estimate';
  /** How many purchases the interval was learned from. */
  basedOn: number;
};

/**
 * The prediction engine from the deck: the gap between repeat purchases of the
 * same item is its usage rate. With fewer than two purchases we fall back to
 * the AI's first estimate.
 */
export function predict(item: PantryItem, now = new Date()): Prediction {
  const times = item.purchases.map((d) => new Date(d).getTime()).sort((a, b) => a - b);
  const last = times.at(-1) ?? now.getTime();

  let intervalDays = item.aiRestockDays;
  let source: Prediction['source'] = 'estimate';
  if (times.length >= 2) {
    const gaps: number[] = [];
    for (let i = 1; i < times.length; i++) gaps.push((times[i] - times[i - 1]) / DAY);
    // Weight recent gaps more, so the rhythm adapts as habits change.
    let total = 0;
    let weights = 0;
    gaps.forEach((g, i) => {
      const w = i + 1;
      total += g * w;
      weights += w;
    });
    intervalDays = Math.max(1, Math.round(total / weights));
    source = 'learned';
  }

  const runOut = new Date(last + intervalDays * DAY);
  const daysLeft = Math.round((runOut.getTime() - now.getTime()) / DAY);
  return { intervalDays, runOut, daysLeft, source, basedOn: times.length };
}

/** "Runs out Fri", "Ran out 2 days ago", "Runs out in 3 wks". */
export function runOutLabel(p: Prediction): string {
  if (p.daysLeft < 0) return `Ran out ${Math.abs(p.daysLeft)} days ago`;
  if (p.daysLeft === 0) return 'Runs out today';
  if (p.daysLeft === 1) return 'Runs out tomorrow';
  if (p.daysLeft <= 6) {
    return `Runs out ${p.runOut.toLocaleDateString('en-US', { weekday: 'short' })}`;
  }
  if (p.daysLeft < 21) return `Runs out in ${p.daysLeft} days`;
  return `Runs out in ${Math.round(p.daysLeft / 7)} wks`;
}

export function intervalLabel(days: number): string {
  if (days < 14) return `${days} days`;
  return `${Math.round(days / 7)} wks`;
}

/** Items to stage in the restock cart: running out within the window. */
export const RESTOCK_WINDOW_DAYS = 10;
