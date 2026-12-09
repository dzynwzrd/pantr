import { router } from 'expo-router';
import { useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ArrowLeftRight,
  ArrowRight,
  Camera,
  CalendarDays,
  LayoutGrid,
  CircleCheck,
  Hourglass,
  Image as ImageIcon,
  Receipt,
  RefreshCw,
  ShoppingBasket,
  Sparkles,
} from 'lucide-react-native';

import { CATEGORY_ICONS } from '@/components/category-icons';
import { Button, Card, STROKE, T, type IconType } from '@/components/ui';
import { Caps, Colors, Fonts, Shadow } from '@/constants/theme';
import { predict, RESTOCK_WINDOW_DAYS, type Prediction } from '@/lib/predict';
import { useStore } from '@/lib/store';
import { CATEGORY_LABEL, type Category, type PantryItem } from '@/lib/types';


const DAY = 24 * 60 * 60 * 1000;

const STEPS: { title: string; body: string; icon: IconType }[] = [
  { title: 'Snap a receipt', body: 'A photo of the paper one, or a screenshot of an online cart.', icon: Camera },
  { title: 'Sort the items', body: 'Swipe right to keep, left to delete.', icon: ArrowLeftRight },
  { title: 'Restock on time', body: 'PanTree learns how fast you use things and stages your next haul.', icon: RefreshCw },
];

type Row = { item: PantryItem; p: Prediction };

function SectionTitle({ icon: Icon, children }: { icon: IconType; children: ReactNode }) {
  return (
    <View style={styles.sectionRow}>
      <Icon size={16} strokeWidth={STROKE} color={Colors.inkMuted} />
      <T style={styles.section}>{children}</T>
    </View>
  );
}

function relativeDay(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

function greeting(now: Date, name?: string) {
  const h = now.getHours();
  const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const n = name?.trim();
  if (part === 'Up late') return n ? `Up late, ${n}?` : 'Up late?';
  return n ? `${part}, ${n}` : part;
}

function dayLabel(date: Date, now: Date) {
  const days = Math.round((date.getTime() - now.getTime()) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'tomorrow';
  if (days < 7) return date.toLocaleDateString('en-US', { weekday: 'long' });
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const listNames = (rows: Row[]) => {
  const names = rows.map(({ item }) => item.name);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

/** The next shopping trip: when, and what to pick up. Taps through to the cart. */
function NextTrip({ low, firstOut, now }: { low: Row[]; firstOut?: Date; now: Date }) {
  const due = low[0]?.p.runOut;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="Open cart"
      onPress={() => router.navigate('/cart')}
      style={({ pressed }) => [styles.trip, pressed && { opacity: 0.92 }]}>
      <View style={styles.tripHead}>
        <View style={styles.tripIcon}>
          {low.length > 0 ? (
            <ShoppingBasket size={20} strokeWidth={STROKE} color={Colors.onHero} />
          ) : (
            <CircleCheck size={20} strokeWidth={STROKE} color={Colors.onHero} />
          )}
        </View>
        <T style={styles.tripEyebrow}>
          Next trip
        </T>
      </View>

      {low.length > 0 && due ? (
        <>
          <View style={styles.bigRow}>
            <T style={styles.bigNum}>{low.length}</T>
            <T style={styles.bigLabel}>{low.length === 1 ? 'item' : 'items'} running low</T>
          </View>
          <View style={styles.chips}>
            {low.slice(0, 5).map(({ item }) => (
              <View key={item.id} style={styles.chip}>
                <T style={styles.chipText}>{item.name}</T>
              </View>
            ))}
            {low.length > 5 && (
              <View style={styles.chip}>
                <T style={styles.chipText}>+{low.length - 5} more</T>
              </View>
            )}
          </View>
        </>
      ) : (
        <>
          <T style={styles.tripTitle}>Nothing to buy yet</T>
          <T style={styles.tripSub}>
            {firstOut
              ? `The next thing runs out ${dayLabel(firstOut, now)}.`
              : `Nothing runs out in the next ${RESTOCK_WINDOW_DAYS} days.`}
          </T>
        </>
      )}

      <View style={styles.tripLink}>
        <T style={styles.tripLinkText}>Open cart</T>
        <ArrowRight size={18} strokeWidth={2} color={Colors.onHero} />
      </View>
    </Pressable>
  );
}

/** Seven days from today. A dot for each thing that runs out that day; tap a day to see what. */
function WeekStrip({ rows, now }: { rows: Row[]; now: Date }) {
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getTime() + i * DAY);
    // Anything already gone counts as today.
    const items = rows.filter(({ p }) => (i === 0 ? p.daysLeft <= 0 : p.daysLeft === i));
    return { date, items };
  });
  const firstBusy = days.findIndex((d) => d.items.length > 0);
  const [picked, setPicked] = useState<number | null>(null);
  const sel = picked ?? Math.max(0, firstBusy);
  const selDay = days[sel];
  const selName =
    sel === 0 ? 'Today' : sel === 1 ? 'Tomorrow' : selDay.date.toLocaleDateString('en-US', { weekday: 'long' });

  return (
    <View style={{ gap: 8 }}>
      <SectionTitle icon={CalendarDays}>This week</SectionTitle>
      <Card style={{ padding: 10, gap: 10 }}>
        <View style={styles.week}>
          {days.map(({ date, items }, i) => {
            const on = i === sel;
            return (
              <Pressable
                key={i}
                accessibilityRole="button"
                accessibilityLabel={`${date.toLocaleDateString('en-US', { weekday: 'long' })}: ${items.length} running out`}
                accessibilityState={{ selected: on }}
                onPress={() => setPicked(i)}
                style={[styles.day, on && styles.dayOn]}>
                <T style={[styles.dayInitial, on && { color: Colors.onPrimary }]}>
                  {date.toLocaleDateString('en-US', { weekday: 'narrow' })}
                </T>
                <T style={[styles.dayNum, on && { color: Colors.onPrimary }]}>{date.getDate()}</T>
                <View style={styles.dots}>
                  {items.slice(0, 3).map(({ item }) => (
                    <View key={item.id} style={[styles.dot, on && { backgroundColor: Colors.lime }]} />
                  ))}
                </View>
              </Pressable>
            );
          })}
        </View>
        <View style={styles.dayDetail}>
          <T variant="small" style={{ color: Colors.inkSoft }}>
            <T variant="small" style={{ fontFamily: Fonts.semibold, color: Colors.ink }}>
              {selName}:{' '}
            </T>
            {selDay.items.length === 0
              ? 'nothing runs out.'
              : `${listNames(selDay.items)} ${selDay.items.length === 1 ? 'runs' : 'run'} out.`}
          </T>
        </View>
      </Card>
    </View>
  );
}

/** The home screen: when to shop, what's coming this week, what to use up. */
export function Home({
  error,
  onUpload,
  onCamera,
  onSample,
}: {
  error?: string;
  onUpload: () => void;
  onCamera: () => void;
  onSample: () => void;
}) {
  const { pantry, name } = useStore();
  const now = new Date();
  const today = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  const predicted = pantry
    .map((item) => ({ item, p: predict(item, now) }))
    .filter(({ item }) => item.haul !== 'skipped')
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const low = pantry
    .map((item) => ({ item, p: predict(item, now) }))
    .filter(({ item, p }) => item.haul === 'added' || (item.haul !== 'skipped' && p.daysLeft <= RESTOCK_WINDOW_DAYS))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const firstOut = predicted[0]?.p.runOut;

  // Fresh food bought a while back: worth using before it turns.
  const useSoon = predicted
    .filter(({ item }) => item.category === 'perishable')
    .map((r) => {
      const last = r.item.purchases.map((d) => new Date(d).getTime()).sort((a, b) => a - b).at(-1) ?? now.getTime();
      return { ...r, since: Math.floor((now.getTime() - last) / DAY) };
    })
    .filter(({ p, since }) => since >= Math.max(4, Math.round(p.intervalDays * 0.6)))
    .sort((a, b) => b.since - a.since)
    .slice(0, 3);

  // One plain sentence that answers "do I need to shop?"
  const statusLine =
    pantry.length === 0
      ? 'Let’s get your pantry set up.'
      : low.length > 0
        ? dayLabel(low[0].p.runOut, now) === 'today'
          ? 'Time for a grocery run today.'
          : `Shop by ${dayLabel(low[0].p.runOut, now)} to stay stocked.`
        : firstOut
          ? `You’re stocked until ${dayLabel(firstOut, now)}.`
          : 'You’re stocked.';

  // The most recent purchase date, and what was bought that day.
  const lastDate = pantry.flatMap((p) => p.purchases).sort().at(-1);
  const lastDay = lastDate?.slice(0, 10);
  const lastItems = lastDay ? pantry.filter((p) => p.purchases.some((d) => d.slice(0, 10) === lastDay)) : [];
  const lastStore = lastItems.find((p) => p.store)?.store;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={{ gap: 4 }}>
          <T variant="section">{today}</T>
          <T variant="title" style={styles.greeting}>
            {greeting(now, name)}
          </T>
          <T style={styles.statusLine}>{statusLine}</T>
        </View>

        {pantry.length === 0 ? (
          <Card style={{ gap: 16, padding: 20 }}>
            <T variant="heading">Your pantry, without the typing</T>
            {STEPS.map(({ title, body, icon: Icon }) => (
              <View key={title} style={styles.step}>
                <View style={styles.stepNum}>
                  <Icon size={18} strokeWidth={STROKE} color={Colors.ink} />
                </View>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="label">{title}</T>
                  <T variant="small">{body}</T>
                </View>
              </View>
            ))}
          </Card>
        ) : (
          <>
            <NextTrip low={low} firstOut={firstOut} now={now} />
            <WeekStrip rows={predicted} now={now} />

            {useSoon.length > 0 && (
              <View style={{ gap: 8 }}>
                <SectionTitle icon={Hourglass}>Use it soon</SectionTitle>
                <Card style={{ padding: 0, gap: 0 }}>
                  {useSoon.map(({ item, since }, i) => (
                    <View key={item.id} style={[styles.soonRow, i > 0 && styles.divider]}>
                      <T variant="label" style={{ flex: 1 }} numberOfLines={1}>
                        {item.name}
                      </T>
                      <T variant="small">Bought {since} days ago</T>
                    </View>
                  ))}
                </Card>
              </View>
            )}

            <View style={{ gap: 8 }}>
              <SectionTitle icon={LayoutGrid}>Pantry at a glance</SectionTitle>
              <View style={styles.tiles}>
                {(Object.keys(CATEGORY_LABEL) as Category[]).map((c) => {
                  const Icon = CATEGORY_ICONS[c];
                  return (
                    <View key={c} style={styles.tile}>
                      <Icon size={20} strokeWidth={STROKE} color={Colors.inkMuted} />
                      <T style={styles.tileNum}>{pantry.filter((p) => p.category === c).length}</T>
                      <T variant="small">{CATEGORY_LABEL[c]}</T>
                    </View>
                  );
                })}
              </View>
            </View>

            {lastDate && (
              <View style={styles.lastScan}>
                <Receipt size={16} strokeWidth={STROKE} color={Colors.inkMuted} />
                <T variant="small">
                  Last scan: {lastStore ? `${lastStore}, ` : ''}
                  {relativeDay(lastDate)} · {lastItems.length} {lastItems.length === 1 ? 'item' : 'items'}
                </T>
              </View>
            )}
          </>
        )}

        {!!error && (
          <View style={styles.errorBox}>
            <T style={{ color: Colors.warnInk }}>{error}</T>
          </View>
        )}

        {/* After the first scan, the floating scan button is the way in. */}
        {pantry.length === 0 && (
          <View style={{ gap: 10, marginTop: 4 }}>
            <Button icon={Camera} title="Scan Your First Receipt" onPress={onCamera} />
            <Button icon={ImageIcon} title="Upload a Screenshot" kind="secondary" onPress={onUpload} />
            <Button icon={Sparkles} title="Try a Sample Receipt" kind="ghost" onPress={onSample} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 140, gap: 18 },
  greeting: { fontFamily: Fonts.displaySemi, fontSize: 30, lineHeight: 34, letterSpacing: -0.6 },
  statusLine: { fontFamily: Fonts.regular, fontSize: 16, lineHeight: 24, color: Colors.inkSoft },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepNum: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trip: {
    backgroundColor: Colors.hero,
    borderRadius: 24,
    padding: 20,
    gap: 12,
    boxShadow: Shadow,
  },
  tripHead: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  tripIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: 'rgba(242,242,240,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  tripEyebrow: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 18, color: 'rgba(242,242,240,0.75)', ...Caps },
  bigRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bigNum: {
    fontFamily: Fonts.display,
    fontSize: 80,
    lineHeight: 80,
    letterSpacing: -2.4,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  bigLabel: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 22, color: Colors.onHero },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: { flex: 1, backgroundColor: Colors.card, borderRadius: 18, padding: 14, gap: 4, boxShadow: Shadow },
  tileNum: { fontFamily: Fonts.display, fontSize: 28, lineHeight: 32, letterSpacing: -0.6, color: Colors.ink, fontVariant: ['tabular-nums'] },
  tripTitle: { fontFamily: Fonts.displaySemi, fontSize: 26, lineHeight: 30, letterSpacing: -0.4, color: Colors.onHero },
  tripSub: { color: 'rgba(242,242,240,0.8)' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: 'rgba(242,242,240,0.14)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { color: Colors.onHero, fontFamily: Fonts.medium, fontSize: 14 },
  tripLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
    paddingTop: 16,
    paddingBottom: 4,
    borderTopWidth: 1,
    borderTopColor: 'rgba(242,242,240,0.16)',
  },
  tripLinkText: { fontFamily: Fonts.bold, color: Colors.onHero, fontSize: 16, lineHeight: 20 },
  week: { flexDirection: 'row', gap: 4 },
  day: { flex: 1, alignItems: 'center', gap: 2, paddingVertical: 10, borderRadius: 16 },
  dayOn: { backgroundColor: Colors.primary },
  dayInitial: { fontFamily: Fonts.medium, fontSize: 12, color: Colors.inkMuted },
  dayNum: { fontFamily: Fonts.bold, fontSize: 17, color: Colors.ink, fontVariant: ['tabular-nums'] },
  dots: { flexDirection: 'row', gap: 3, height: 6, alignItems: 'center', marginTop: 2 },
  dot: { width: 5, height: 5, borderRadius: 3, backgroundColor: Colors.ink },
  dayDetail: { paddingHorizontal: 8, paddingBottom: 6 },
  sectionRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  lastScan: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  section: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 18, color: Colors.inkMuted, ...Caps },
  soonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  errorBox: { backgroundColor: Colors.warnBg, borderRadius: 14, padding: 12 },
});
