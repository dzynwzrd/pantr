import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';

import type { SavingsEntry, SentHaul } from './haul';
import type { RetailerId } from './retailers';
import type { Category, PantryItem, ParsedItem } from './types';

export const PREFERENCE_OPTIONS = ['Nut allergy', 'Gluten-free', 'Dairy-free', 'Vegetarian', 'Low sodium'] as const;

type State = {
  pantry: PantryItem[];
  preferences: string[];
  /** What the home greeting calls you. Optional. */
  name?: string;
  /** Stores whose carts PanTree can fill (mocked in this build). */
  connected?: RetailerId[];
  /** The last haul sent to a store; its items stay out of the next one until bought. */
  sentHaul?: SentHaul;
  /** Every saving PanTree found, for the savings card. */
  savings?: SavingsEntry[];
  /** Monthly goal. Defaults to saving $60. */
  goal?: Goal;
};

export type Goal = { kind: 'savings' | 'budget'; amount: number };
export const DEFAULT_GOAL: Goal = { kind: 'savings', amount: 60 };

type Store = State & {
  ready: boolean;
  /** Add parsed receipt items. `daysAgoHistory` back-fills earlier purchases (demo data). */
  addReceipt: (items: ParsedItem[], store: string | null, daysAgoHistory?: Record<string, number[]>) => void;
  setCategory: (id: string, category: Category) => void;
  removeItem: (id: string) => void;
  /** Swipe right = "added", swipe left = "skipped", undefined = back to the prediction. */
  setHaul: (id: string, haul: PantryItem['haul']) => void;
  togglePreference: (pref: string) => void;
  setName: (name: string) => void;
  connected: RetailerId[];
  toggleConnected: (id: RetailerId) => void;
  sentHaul?: SentHaul;
  savings: SavingsEntry[];
  goal: Goal;
  setGoal: (goal: Goal) => void;
  /** Send the haul to a store: remembers it and logs the saving. */
  sendHaul: (haul: SentHaul) => void;
  /** Demo data: seed past savings once, if there are none yet. */
  seedSavings: (entries: SavingsEntry[]) => void;
  /** Demo control: move every date back, as if `days` had passed. */
  timeTravel: (days: number) => void;
  /** True while a receipt is being read or sorted; hides the scan button. */
  scanBusy: boolean;
  setScanBusy: (busy: boolean) => void;
  clearPantry: () => void;
};

const KEY = 'pantree/state/v1';
const DAY = 24 * 60 * 60 * 1000;
const Ctx = createContext<Store | null>(null);

const norm = (s: string) => s.trim().toLowerCase().replace(/\s+/g, ' ');
const newId = () => Math.random().toString(36).slice(2, 10);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<State>({ pantry: [], preferences: [] });
  const [ready, setReady] = useState(false);
  const [scanBusy, setScanBusy] = useState(false);

  useEffect(() => {
    AsyncStorage.getItem(KEY)
      .then((raw) => {
        if (raw) setState(JSON.parse(raw));
      })
      .catch(() => {})
      .finally(() => setReady(true));
  }, []);

  useEffect(() => {
    if (ready) AsyncStorage.setItem(KEY, JSON.stringify(state)).catch(() => {});
  }, [state, ready]);

  const value = useMemo<Store>(
    () => ({
      ...state,
      connected: state.connected ?? [],
      savings: state.savings ?? [],
      goal: state.goal ?? DEFAULT_GOAL,
      ready,
      scanBusy,
      setScanBusy,
      addReceipt: (items, store, history) =>
        setState((s) => {
          const pantry = [...s.pantry];
          const today = new Date().toISOString();
          for (const it of items) {
            const past = (history?.[it.name] ?? []).map((d) => new Date(Date.now() - d * DAY).toISOString());
            const i = pantry.findIndex((p) => norm(p.name) === norm(it.name));
            if (i >= 0) {
              const prev = pantry[i];
              pantry[i] = {
                ...prev,
                quantity: it.quantity,
                category: prev.userCorrected ? prev.category : it.category,
                purchases: [...prev.purchases, ...past, today].sort(),
                aiRestockDays: it.restockDays,
                store,
                price: it.price,
                conflicts: it.conflicts,
                haul: undefined, // just bought, so any skip/add is done
              };
            } else {
              pantry.push({
                id: newId(),
                name: it.name,
                quantity: it.quantity,
                category: it.category,
                purchases: [...past, today].sort(),
                aiRestockDays: it.restockDays,
                store,
                price: it.price,
                conflicts: it.conflicts,
              });
            }
          }
          const bought = new Set(
            pantry.filter((p) => items.some((it) => norm(it.name) === norm(p.name))).map((p) => p.id),
          );
          const sentHaul = s.sentHaul && { ...s.sentHaul, ids: s.sentHaul.ids.filter((id) => !bought.has(id)) };
          return { ...s, pantry, sentHaul: sentHaul && sentHaul.ids.length > 0 ? sentHaul : undefined };
        }),
      setCategory: (id, category) =>
        setState((s) => ({
          ...s,
          pantry: s.pantry.map((p) => (p.id === id ? { ...p, category, userCorrected: true } : p)),
        })),
      removeItem: (id) =>
        setState((s) => ({
          ...s,
          pantry: s.pantry.filter((p) => p.id !== id),
        })),
      setHaul: (id, haul) =>
        setState((s) => ({
          ...s,
          pantry: s.pantry.map((p) => (p.id === id ? { ...p, haul } : p)),
        })),
      setName: (name) => setState((s) => ({ ...s, name })),
      setGoal: (goal) => setState((s) => ({ ...s, goal })),
      sendHaul: (haul) =>
        setState((s) => ({
          ...s,
          sentHaul: haul,
          savings: [
            ...(s.savings ?? []),
            {
              at: haul.at,
              kind: 'store',
              amount: haul.savings,
              label: `Haul sent to ${haul.retailer === 'instacart' ? 'Instacart' : haul.retailer === 'kroger' ? 'Kroger' : 'Walmart'}`,
              detail: `${haul.ids.length} items, cheapest store for the list`,
            },
          ],
        })),
      seedSavings: (entries) => setState((s) => ((s.savings ?? []).length > 0 ? s : { ...s, savings: entries })),
      timeTravel: (days) =>
        setState((s) => {
          const back = (iso: string) => new Date(new Date(iso).getTime() - days * DAY).toISOString();
          return {
            ...s,
            pantry: s.pantry.map((p) => ({ ...p, purchases: p.purchases.map(back) })),
            sentHaul: s.sentHaul && { ...s.sentHaul, at: back(s.sentHaul.at) },
          };
        }),
      toggleConnected: (id) =>
        setState((s) => {
          const c = s.connected ?? [];
          return {
            ...s,
            connected: c.includes(id) ? c.filter((x) => x !== id) : [...c, id],
          };
        }),
      togglePreference: (pref) =>
        setState((s) => ({
          ...s,
          preferences: s.preferences.includes(pref)
            ? s.preferences.filter((p) => p !== pref)
            : [...s.preferences, pref],
        })),
      clearPantry: () => setState((s) => ({ ...s, pantry: [], sentHaul: undefined, savings: [] })),
    }),
    [state, ready, scanBusy],
  );

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useStore() {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}

/** Only the conflicts that match preferences the user currently has on. */
export function activeConflicts(conflicts: string[] | undefined, prefs: string[]) {
  return (conflicts ?? []).filter((c) => prefs.includes(c));
}
