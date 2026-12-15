import type { Haul } from './haul';

/**
 * Autopilot: Level 3 autonomy. Pantr sends the haul to the user's cart on a set day,
 * inside rules they chose, and only stops to ask when something falls outside them.
 * Checkout always stays with the user (the store APIs can't check out anyway).
 */
export type Autopilot = {
  on: boolean;
  /** 0 = Sunday … 6 = Saturday. */
  day: number;
  /** Most a single automatic send may cost. Anything over, Pantr asks first. */
  cap: number;
};

export const DEFAULT_AUTOPILOT: Autopilot = { on: false, day: 4, cap: 60 };

/** When the current haul is due to go out. */
export type AutoPlan = { at: string };

/** What Pantr sent on its own, for the "I sent it" card. */
export type AutoNote = { at: string };

export const SEND_HOUR = 9;
export const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** The next `day` at 9am that is still ahead of `from`. */
export function nextSend(day: number, from: Date): Date {
  const d = new Date(from);
  d.setHours(SEND_HOUR, 0, 0, 0);
  const ahead = (day - d.getDay() + 7) % 7;
  d.setDate(d.getDate() + ahead);
  if (d.getTime() <= from.getTime()) d.setDate(d.getDate() + 7);
  return d;
}

/** "today at 9am", "tomorrow at 9am", "Thursday at 9am". */
export function whenLabel(at: Date, now: Date): string {
  const start = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  const days = Math.round((start(at) - start(now)) / 86_400_000);
  const day =
    days === 0 ? 'today' : days === 1 ? 'tomorrow' : days < 7 ? DAYS[at.getDay()] : `next ${DAYS[at.getDay()]}`;
  return `${day} at ${SEND_HOUR}am`;
}

/**
 * Where Autopilot stands for this haul:
 * - scheduled: inside the rules, it goes out on its own
 * - overCap: costs more than the cap, so Pantr waits for the user
 * - needsStore: the haul's store isn't connected, so there's nowhere to send it
 */
export type AutoStatus = 'off' | 'scheduled' | 'overCap' | 'needsStore';

export function autoStatus(auto: Autopilot, haul: Haul | null, connected: string[]): AutoStatus {
  if (!auto.on || !haul) return 'off';
  if (!connected.includes(haul.retailer.id)) return 'needsStore';
  if (haul.total > auto.cap) return 'overCap';
  return 'scheduled';
}
