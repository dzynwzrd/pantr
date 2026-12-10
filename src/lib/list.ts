import type { Category, PantryItem } from './types';

/**
 * Reads a messy grocery list (from Notes, a text, anywhere) and sorts each line:
 * matched to something you already buy, new, unclear, already on the haul, or
 * not groceries at all. Runs on the phone with simple rules, so it works offline;
 * a later build can hand the same lines to the AI for harder cases.
 */

export type ListLine = { key: string; line: string };
export type Matched = ListLine & { item: PantryItem };
export type Fresh = ListLine & { name: string; category: Category; quantity: string };
export type Unsure = ListLine & {
  name: string;
  category: Category;
  reason: 'vague' | 'conflict';
  conflict?: string;
  itemId?: string;
};
export type ListResult = { matched: Matched[]; fresh: Fresh[]; unsure: Unsure[]; already: string[]; skipped: string[] };

/** The sample note for the demo: matches, a new item, a vague line, a nut conflict and two to-dos. */
export const SAMPLE_LIST = `bananas
yogurt (the greek one)
paper towels
milk (oat!!)
eggs
stuff for tacos
almond butter
call mom
pick up dry cleaning`;

const STOP = new Set([
  'the',
  'a',
  'an',
  'some',
  'more',
  'good',
  'one',
  'of',
  'and',
  'or',
  'my',
  'our',
  'usual',
  'again',
  'big',
  'small',
  'fresh',
  'pack',
  'bag',
  'box',
]);
const TODO =
  /^(call|text|email|pick up|drop off|pay|book|schedule|meet|return|clean|fix|mail|send|renew|remind|walk|feed)\b/i;
const VAGUE =
  /\b(stuff|things|something|anything|whatever|snacks? for|for (tacos|dinner|lunch|breakfast|the party|the week))\b/i;
const LEAD = /^(buy|get|grab|need|more|some)\s+/i;

const CATEGORY_WORDS: [Category, RegExp][] = [
  [
    'household',
    /\b(towel|tissue|toilet|tp|soap|detergent|foil|wrap|bag|sponge|bleach|cleaner|trash|napkin|battery|batterie)s?\b/i,
  ],
  [
    'perishable',
    /\b(milk|egg|yogurt|cheese|butter|cream|bread|banana|apple|berr|spinach|lettuce|tomato|onion|avocado|chicken|beef|pork|fish|salmon|tortilla|fruit|veg|herb|lemon|lime)/i,
  ],
];
const RESTOCK: Record<Category, number> = { perishable: 7, pantry: 21, household: 30 };

/** Rough rules for each dietary preference. Only the ones the person has on are checked. */
const CONFLICTS: Record<string, { hit: RegExp; unless?: RegExp }> = {
  'Nut allergy': {
    hit: /\b(almond|peanut|cashew|walnut|pecan|hazelnut|pistachio|nut|nutella|trail mix)/i,
    unless: /\b(nutmeg|coconut)\b/i,
  },
  'Gluten-free': { hit: /\b(bread|pasta|flour|cereal|cracker|bagel|beer|couscous)/i, unless: /gluten[- ]?free/i },
  'Dairy-free': {
    hit: /\b(milk|cheese|yogurt|cream|butter)/i,
    unless: /\b(oat|almond|soy|coconut|peanut|cashew|nut)\b/i,
  },
  Vegetarian: { hit: /\b(chicken|beef|pork|bacon|turkey|ham|fish|salmon|tuna|sausage|steak)/i },
  'Low sodium': { hit: /\b(chips|ramen|soy sauce|pretzel|pickle|jerky)/i },
};

const singular = (w: string) =>
  w.endsWith('ies') ? `${w.slice(0, -3)}y` : w.endsWith('s') && !w.endsWith('ss') && w.length > 3 ? w.slice(0, -1) : w;

/** The words of a line, as written (for display). */
function words(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w && !STOP.has(w));
}

/** The same words, singular, for matching ("bananas" finds "Organic Bananas"). */
const tokens = (text: string) => words(text).map(singular);

const title = (words: string[]) => words.map((w) => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');

/** Splits on new lines and on commas outside parentheses, and strips bullets. */
export function splitList(text: string) {
  const out: string[] = [];
  for (const raw of text.split(/\r?\n/)) {
    let depth = 0;
    let cur = '';
    for (const ch of raw) {
      if (ch === '(') depth++;
      if (ch === ')') depth = Math.max(0, depth - 1);
      if (ch === ',' && depth === 0) {
        out.push(cur);
        cur = '';
      } else cur += ch;
    }
    out.push(cur);
  }
  return out.map((l) => l.replace(/^\s*([-*•·]|\[[ x]?\]|\d+[.)])\s*/i, '').trim()).filter((l) => l.length > 0);
}

export function parseList(text: string, pantry: PantryItem[], prefs: string[], onHaul: Set<string>): ListResult {
  const res: ListResult = { matched: [], fresh: [], unsure: [], already: [], skipped: [] };
  const seen = new Set<string>();
  splitList(text).forEach((line, i) => {
    const key = `l${i}`;
    if (TODO.test(line)) return res.skipped.push(line);

    let rest = line.replace(LEAD, '');
    let quantity = '';
    const q = rest.match(/^(\d+)\s*x?\s+/i) ?? rest.match(/\s+x\s*(\d+)$/i);
    if (q) {
      quantity = q[1];
      rest = rest.replace(q[0], ' ').trim();
    }
    const paren = rest.match(/\(([^)]*)\)/);
    const main = tokens(rest.replace(/\([^)]*\)/g, ' '));
    const extra = paren ? tokens(paren[1]) : [];
    const all = [...extra, ...main];
    if (all.length === 0) return res.skipped.push(line);

    const shownMain = words(rest.replace(/\([^)]*\)/g, ' '));
    const shownExtra = paren ? words(paren[1]) : [];
    const name = title(shownExtra.length > 0 && shownExtra.length <= 2 ? [...shownExtra, ...shownMain] : shownMain);
    const category = CATEGORY_WORDS.find(([, re]) => re.test(line))?.[0] ?? 'pantry';

    if (VAGUE.test(line)) {
      res.unsure.push({ key, line, name: title(shownMain), category, reason: 'vague' });
      return;
    }

    // Something they already buy: every word of the line is in its name, or the other way round.
    const item = pantry.find((p) => {
      const it = new Set(tokens(p.name));
      const lt = new Set(all);
      return all.every((w) => it.has(w)) || [...it].every((w) => lt.has(w));
    });
    if (item && seen.has(item.id)) return;
    if (item) seen.add(item.id);

    const conflict = prefs.find((p) => CONFLICTS[p] && CONFLICTS[p].hit.test(line) && !CONFLICTS[p].unless?.test(line));
    if (conflict) {
      res.unsure.push({
        key,
        line,
        name: item?.name ?? name,
        category: item?.category ?? category,
        reason: 'conflict',
        conflict,
        itemId: item?.id,
      });
      return;
    }
    if (item) {
      if (onHaul.has(item.id)) res.already.push(item.name);
      else res.matched.push({ key, line, item });
      return;
    }
    res.fresh.push({ key, line, name, category, quantity: quantity || '1' });
  });
  return res;
}

export const restockDays = (c: Category) => RESTOCK[c];
