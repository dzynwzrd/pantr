import { router } from 'expo-router';
import Animated, { FadeInDown } from 'react-native-reanimated';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  ArrowLeftRight,
  Camera,
  Check,
  Image as ImageIcon,
  Link2,
  Plane,
  RefreshCw,
  Send,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react-native';

import { PantrLogo } from '@/components/brand-logo';
import { GoalScreen } from '@/components/goal-screen';
import { Legend, OLIVE, SavingsBar, SavingsScreen, type Rect } from '@/components/savings';
import { SentSheet, type SentInfo } from '@/components/sent-sheet';
import { StoreLogo } from '@/components/store-logo';
import { Button, Card, STROKE, T, type IconType } from '@/components/ui';
import { Caps, Colors, Fonts, Shadow, ShadowCta } from '@/constants/theme';
import { autoStatus, whenLabel, type AutoStatus } from '@/lib/autopilot';
import { budgetStatus, buildHaul, insights, money, monthSavings, monthSpend, type Haul } from '@/lib/haul';
import { predict, type Prediction } from '@/lib/predict';
import { retailer } from '@/lib/retailers';
import { useStore } from '@/lib/store';
import type { PantryItem } from '@/lib/types';

const DAY = 24 * 60 * 60 * 1000;

const STEPS: { title: string; body: string; icon: IconType }[] = [
  { title: 'Snap a receipt', body: 'A photo of the paper one, or a screenshot of an online cart.', icon: Camera },
  { title: 'Sort the items', body: 'Swipe right to keep, left to delete.', icon: ArrowLeftRight },
  {
    title: 'Restock on time',
    body: 'I learn how fast you use things and line up your next haul.',
    icon: RefreshCw,
  },
];

type Row = { item: PantryItem; p: Prediction };

function greeting(now: Date, name?: string) {
  const h = now.getHours();
  const part = h < 5 ? 'Up late' : h < 12 ? 'Good morning' : h < 17 ? 'Good afternoon' : 'Good evening';
  const n = name?.trim();
  if (part === 'Up late') return n ? `Up late, ${n}?` : 'Up late?';
  return n ? `${part}, ${n}` : part;
}

const listNames = (rows: Row[]) => {
  const names = rows.map(({ item }) => item.name);
  if (names.length <= 2) return names.join(' and ');
  return `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;
};

/** The haul is ready: what, how much, where, and one tap to send it. */
function HaulHero({
  haul,
  connected,
  onSend,
  onConnect,
  onReview,
  auto,
  onSkip,
}: {
  haul: Haul;
  connected: boolean;
  onSend: () => void;
  onConnect: () => void;
  onReview: () => void;
  /** Autopilot's view of this haul, when it's on. */
  auto?: { status: AutoStatus; when?: string; cap: number };
  onSkip: () => void;
}) {
  const r = haul.retailer;
  const n = haul.rows.length;
  const status = auto?.status ?? 'off';
  const scheduled = status === 'scheduled' && !!auto?.when;
  const note =
    status === 'scheduled'
      ? auto?.when
        ? `I’ll send it to ${r.name} ${auto.when}. Nothing for you to do.`
        : null
      : status === 'overCap'
        ? `This one’s ${money(haul.total)}, over your ${money(auto!.cap)} cap, so I’m waiting for your OK.`
        : status === 'needsStore'
          ? `Connect ${r.name} and I’ll take it from here.`
          : null;
  return (
    <View style={styles.hero}>
      <View style={styles.heroHead}>
        <View style={styles.eyebrowRow}>
          <View style={styles.limeDot} />
          <T style={styles.eyebrow}>
            {status === 'off'
              ? 'Next haul · ready'
              : status === 'scheduled'
                ? 'Autopilot · on'
                : 'Autopilot · needs you'}
          </T>
        </View>
        <View style={styles.byPantr}>
          <PantrLogo size={18} tile={false} />
          <T style={styles.heroMeta}>Built by Pantr</T>
        </View>
      </View>
      <View style={styles.bigRow}>
        <T style={styles.bigNum}>{n}</T>
        <View style={{ flex: 1, gap: 4, paddingBottom: 4 }}>
          <T style={styles.bigLabel}>
            {n === 1 ? 'item' : 'items'} · {money(haul.total)}
          </T>
          <T style={styles.heroLine}>{haul.line}</T>
        </View>
      </View>
      <View style={styles.heroRule} />
      <View style={styles.storeRow}>
        <StoreLogo r={r} />
        <View style={{ flex: 1, gap: 2 }}>
          <T style={styles.storeName}>{r.name}</T>
          <T style={styles.heroMeta}>{r.id === 'instacart' ? 'Any store near you' : 'Cheapest for this list'}</T>
        </View>
        {haul.savings > 0 && <T style={styles.saves}>Saves {money(haul.savings)}</T>}
      </View>
      {note && (
        <View style={styles.autoNote}>
          <Plane size={18} strokeWidth={STROKE} color={Colors.lime} />
          <T style={styles.autoNoteText}>{note}</T>
        </View>
      )}
      <View style={{ gap: 4 }}>
        <Pressable
          accessibilityRole="button"
          onPress={connected ? onSend : onConnect}
          style={({ pressed }) => [styles.heroBtn, pressed && { opacity: 0.85 }]}>
          {connected ? (
            <Send size={20} strokeWidth={STROKE} color={Colors.ink} />
          ) : (
            <Link2 size={20} strokeWidth={STROKE} color={Colors.ink} />
          )}
          <T style={styles.heroBtnText}>{!connected ? `Connect ${r.name}` : scheduled ? 'Send Now' : r.send}</T>
        </Pressable>
        {scheduled ? (
          <View style={styles.ghostRow}>
            <Pressable accessibilityRole="button" onPress={onSkip} style={[styles.heroGhost, { flex: 1 }]}>
              <T style={styles.heroGhostText}>Skip This Week</T>
            </Pressable>
            <View style={styles.ghostDivider} />
            <Pressable accessibilityRole="button" onPress={onReview} style={[styles.heroGhost, { flex: 1 }]}>
              <T style={styles.heroGhostText}>Review Items</T>
            </Pressable>
          </View>
        ) : (
          <Pressable accessibilityRole="button" onPress={onReview} style={styles.heroGhost}>
            <T style={styles.heroGhostText}>
              Review the {n} {n === 1 ? 'Item' : 'Items'}
            </T>
          </Pressable>
        )}
      </View>
    </View>
  );
}

/** Nothing to buy: when the next shop is, and a dot per run-out this week. */
function StockedHero({ rows, now }: { rows: Row[]; now: Date }) {
  const first = rows[0]?.p.runOut;
  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now.getTime() + i * DAY);
    return { date, count: rows.filter(({ p }) => (i === 0 ? p.daysLeft <= 0 : p.daysLeft === i)).length };
  });
  const firstBusy = days.findIndex((d) => d.count > 0);
  const busy = rows.filter(({ p }) => p.daysLeft <= 6).slice(0, 3);
  return (
    <View style={styles.hero}>
      <View style={styles.eyebrowRow}>
        <View style={[styles.limeDot, { backgroundColor: 'rgba(242,242,240,0.5)' }]} />
        <T style={styles.eyebrow}>
          {first ? (
            <>
              Stocked till{' '}
              <T style={[styles.eyebrow, { color: Colors.lime }]}>
                {first.toLocaleDateString('en-US', { weekday: 'short' })}
              </T>
            </>
          ) : (
            'All stocked'
          )}
        </T>
      </View>
      <View style={{ gap: 6 }}>
        <T style={styles.stockedTitle}>Nothing to buy yet</T>
        <T style={styles.heroLine}>Your pantry’s looking smug. I’ll build the next haul when it’s time.</T>
      </View>
      <View style={styles.week} accessibilityLabel="Run-outs this week">
        {days.map(({ date, count }, i) => (
          <View key={i} style={styles.weekDay}>
            <T style={[styles.weekInitial, i === 0 && { color: Colors.onHero }]}>
              {date.toLocaleDateString('en-US', { weekday: 'narrow' })}
            </T>
            {count > 0 ? (
              <T style={[styles.weekCount, i === firstBusy && { color: Colors.lime }]}>{count}</T>
            ) : (
              <View style={[styles.weekDot, i === 0 && { backgroundColor: Colors.lime }]} />
            )}
          </View>
        ))}
      </View>
      {busy.length > 0 && (
        <T style={styles.heroMeta}>
          {listNames(busy)} {busy.length === 1 ? 'runs' : 'run'} out this week.
        </T>
      )}
    </View>
  );
}

/** What PanTree noticed, one card per insight, side by side. */
function Noticed({ now }: { now: Date }) {
  const { pantry } = useStore();
  const list = insights(pantry, now);
  if (list.length === 0) return null;
  return (
    <View style={{ gap: 12 }}>
      <View style={styles.byPantr}>
        <PantrLogo size={22} tile={false} />
        <T variant="section">Pantr noticed</T>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        // Room above and below so the scroller doesn't clip the cards' shadows.
        style={{ marginHorizontal: -20, marginVertical: -18 }}
        contentContainerStyle={{ paddingHorizontal: 20, paddingVertical: 18, gap: 12 }}>
        {list.map((i, n) => (
          <View key={i.id} style={[styles.notice, list.length === 1 && { width: 350 }]}>
            <View style={[styles.noticeIcon, n === 0 && { backgroundColor: Colors.lime }]}>
              {i.kind === 'pace' ? (
                <TrendingUp size={18} strokeWidth={STROKE} color={n === 0 ? Colors.onLime : Colors.ink} />
              ) : (
                <Tag size={18} strokeWidth={STROKE} color={n === 0 ? Colors.onLime : Colors.ink} />
              )}
            </View>
            <T variant="label">{i.title}</T>
            <T style={styles.noticeBody}>{i.body}</T>
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

function SavingsCard({ now, onOpen, onGoal }: { now: Date; onOpen: () => void; onGoal: () => void }) {
  const { savings, goal, pantry } = useStore();
  const m = monthSavings(savings, now);
  const month = now.toLocaleDateString('en-US', { month: 'long' });

  if (goal.kind === 'budget') {
    const spent = monthSpend(pantry, 0, now);
    const status = budgetStatus(spent, goal.amount, now);
    const left = goal.amount - spent;
    return (
      <Card style={{ padding: 20, gap: 16 }}>
        <View style={styles.cardHead}>
          <T variant="section">Spent in {month}</T>
          <Pressable accessibilityRole="button" onPress={onOpen} hitSlop={8}>
            <T style={styles.link}>Savings</T>
          </Pressable>
        </View>
        <View style={styles.amountRow}>
          <T style={styles.amountBig}>{money(spent)}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Change goal" onPress={onGoal} hitSlop={8}>
            <T variant="small" style={styles.goalLink}>
              of your {money(goal.amount)} budget
            </T>
          </Pressable>
        </View>
        <SavingsBar store={Math.min(spent, goal.amount)} waste={0} goal={goal.amount} />
        <T variant="small">
          {status === 'over'
            ? `A bit over this month, by ${money(-left)}. No stress, I’ll keep the next hauls lean.`
            : status === 'ahead'
              ? `Spending a little fast for this point in the month. ${money(left)} left.`
              : `On track. ${money(left)} left this month.`}
          {m.total > 0 ? ` I’ve saved you ${money(m.total)} so far.` : ''}
        </T>
      </Card>
    );
  }

  if (m.total <= 0 && m.all <= 0) return null;
  return (
    <Pressable accessibilityRole="button" accessibilityLabel="See savings" onPress={onOpen}>
      <Card style={{ padding: 20, gap: 16 }}>
        <View style={styles.cardHead}>
          <T variant="section">Saved in {month}</T>
          <T style={styles.link}>See All</T>
        </View>
        <View style={styles.amountRow}>
          <T style={styles.amountBig}>{money(m.total)}</T>
          <Pressable accessibilityRole="button" accessibilityLabel="Change goal" onPress={onGoal} hitSlop={8}>
            <T variant="small" style={styles.goalLink}>
              of your {money(goal.amount)} goal
            </T>
          </Pressable>
        </View>
        <SavingsBar store={m.store} waste={m.waste} goal={goal.amount} />
        <View style={{ gap: 8 }}>
          <Legend color={Colors.ink} label="Cheaper stores" value={money(m.store)} />
          <Legend color={OLIVE} label="Nothing went to waste" value={money(m.waste)} />
        </View>
        <T variant="small">{money(m.all)} saved since you started.</T>
      </Card>
    </Pressable>
  );
}

/** Home: the AI's finished work up top, everything that backs it up below. */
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
  const {
    pantry,
    name,
    connected,
    sentHaul,
    toggleConnected,
    sendHaul,
    setScanBusy,
    autopilot,
    autoPlan,
    setAutoPlan,
    autoNote,
  } = useStore();
  const [sent, setSent] = useState<SentInfo | null>(null);
  const [savingsOpen, setSavingsOpen] = useState(false);
  const [origin, setOrigin] = useState<Rect | null>(null);
  const [host, setHost] = useState({ w: 0, h: 0 });
  const hostRef = useRef<ComponentRef<typeof View>>(null);
  const cardRef = useRef<ComponentRef<typeof View>>(null);

  /** Open the savings screen from the card, so it can grow out of it. */
  function openSavings() {
    const card = cardRef.current;
    const root = hostRef.current;
    if (!card || !root) return setSavingsOpen(true);
    card.measureInWindow((x, y, w, h) => {
      root.measureInWindow((rx, ry, rw) => {
        // On web the phone preview may be scaled; window sizes are scaled, layout sizes aren't.
        const k = host.w > 0 && rw > 0 ? rw / host.w : 1;
        setOrigin({ x: (x - rx) / k, y: (y - ry) / k, w: w / k, h: h / k });
        setSavingsOpen(true);
      });
    });
  }
  const [goalOpen, setGoalOpen] = useState(false);
  // The floating nav and scan button step aside while a sheet or screen is up.
  const overlay = !!sent || savingsOpen || goalOpen;
  useEffect(() => {
    if (overlay) {
      setScanBusy(true);
      return () => setScanBusy(false);
    }
  }, [overlay, setScanBusy]);
  const now = new Date();
  const today = now.toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' });

  const predicted = pantry
    .map((item) => ({ item, p: predict(item, now) }))
    .filter(({ item }) => item.haul !== 'skipped' && !sentHaul?.ids.includes(item.id))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const haul = buildHaul(pantry, connected, sentHaul, now);

  // Fresh food bought a while back: worth using before it turns.
  const useSoon = pantry
    .map((item) => ({ item, p: predict(item, now) }))
    .filter(({ item }) => item.category === 'perishable')
    .map((r) => {
      const last =
        r.item.purchases
          .map((d) => new Date(d).getTime())
          .sort((a, b) => a - b)
          .at(-1) ?? now.getTime();
      return { ...r, since: Math.floor((now.getTime() - last) / DAY) };
    })
    .filter(({ p, since }) => since >= Math.max(4, Math.round(p.intervalDays * 0.6)))
    .sort((a, b) => b.since - a.since)
    .slice(0, 2);

  function send() {
    if (!haul) return;
    const r = haul.retailer;
    sendHaul({
      at: new Date().toISOString(),
      retailer: r.id,
      ids: haul.rows.map(({ item }) => item.id),
      total: haul.total,
      savings: haul.savings,
    });
    setSent({ retailer: r, names: haul.rows.map(({ item }) => item.name), total: haul.total, savings: haul.savings });
  }

  const pending = sentHaul && retailer(sentHaul.retailer);
  // The last send was Autopilot's own: say so in Pantr's voice.
  const autoSent = !!(pending && autoNote && autoNote.at === sentHaul.at);
  const status = autoStatus(autopilot, haul, connected);
  const auto =
    status === 'off'
      ? undefined
      : { status, cap: autopilot.cap, when: autoPlan ? whenLabel(new Date(autoPlan.at), now) : undefined };

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      {/* Same frame the overlays use: measures the screen for the savings transition. */}
      <View
        ref={hostRef}
        collapsable={false}
        pointerEvents="none"
        style={styles.host}
        onLayout={(e) => setHost({ w: e.nativeEvent.layout.width, h: e.nativeEvent.layout.height })}
      />
      <ScrollView contentContainerStyle={styles.list}>
        <View style={{ gap: 6 }}>
          <T variant="section">{today}</T>
          <T variant="title" style={styles.greeting}>
            {greeting(now, name)}
          </T>
          {pantry.length === 0 && <T style={styles.statusLine}>Let’s get your pantry set up.</T>}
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
            {haul ? (
              <HaulHero
                haul={haul}
                connected={connected.includes(haul.retailer.id)}
                onSend={send}
                onConnect={() => toggleConnected(haul.retailer.id)}
                onReview={() => router.navigate('/cart')}
                auto={auto}
                onSkip={() =>
                  autoPlan && setAutoPlan({ at: new Date(new Date(autoPlan.at).getTime() + 7 * DAY).toISOString() })
                }
              />
            ) : (
              <StockedHero rows={predicted} now={now} />
            )}

            {pending && (
              <Animated.View key={sentHaul.at} entering={autoSent ? FadeInDown.duration(360) : undefined}>
                <Card style={styles.pending}>
                  <View style={[styles.pendingTick, autoSent && styles.pendingAuto]}>
                    {autoSent ? (
                      <Plane size={20} strokeWidth={STROKE} color={Colors.onLime} />
                    ) : (
                      <Check size={20} strokeWidth={2} color={Colors.successInk} />
                    )}
                  </View>
                  <View style={{ flex: 1, gap: 2 }}>
                    <T variant="label">
                      {autoSent ? 'I sent ' : ''}
                      {sentHaul.ids.length} {sentHaul.ids.length === 1 ? 'item' : 'items'} {autoSent ? 'to' : 'in'} your{' '}
                      {pending.name} {pending.id === 'instacart' ? 'list' : 'cart'}
                    </T>
                    <T variant="small">
                      {autoSent
                        ? `On Autopilot, ${new Date(sentHaul.at).toLocaleDateString('en-US', { weekday: 'long' })}. Check out whenever you’re ready.`
                        : `Check out in the ${pending.name} app. You saved ${money(sentHaul.savings)}.`}
                    </T>
                  </View>
                </Card>
              </Animated.View>
            )}

            <Noticed now={now} />
            <View ref={cardRef} collapsable={false}>
              <SavingsCard now={now} onOpen={openSavings} onGoal={() => setGoalOpen(true)} />
            </View>

            {useSoon.length > 0 && (
              <View style={{ gap: 12 }}>
                <T variant="section">Use it soon</T>
                <View style={styles.soonGrid}>
                  {useSoon.map(({ item, since }) => (
                    <Card key={item.id} style={styles.soon}>
                      <T variant="label" numberOfLines={1}>
                        {item.name}
                      </T>
                      <T variant="small">Bought {since} days ago</T>
                    </Card>
                  ))}
                </View>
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
      <SentSheet sent={sent} onClose={() => setSent(null)} />
      <SavingsScreen
        visible={savingsOpen}
        onClose={() => setSavingsOpen(false)}
        onGoal={() => setGoalOpen(true)}
        origin={origin}
        host={host}
      />
      {goalOpen && <GoalScreen onClose={() => setGoalOpen(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  byPantr: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  screen: { flex: 1, backgroundColor: Colors.bg },
  host: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0 },
  list: { padding: 20, paddingBottom: 140, gap: 28 },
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
  hero: { backgroundColor: Colors.hero, borderRadius: 24, padding: 24, gap: 20, boxShadow: Shadow },
  heroHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  eyebrowRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  limeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.lime },
  eyebrow: { fontFamily: Fonts.bold, fontSize: 13, lineHeight: 18, color: Colors.onHero, ...Caps },
  heroMeta: { fontFamily: Fonts.medium, fontSize: 13, lineHeight: 18, color: 'rgba(242,242,240,0.7)' },
  bigRow: { flexDirection: 'row', alignItems: 'flex-end', gap: 16 },
  bigNum: {
    fontFamily: Fonts.display,
    fontSize: 80,
    lineHeight: 76,
    letterSpacing: -2.4,
    color: Colors.lime,
    fontVariant: ['tabular-nums'],
  },
  bigLabel: { fontFamily: Fonts.bold, fontSize: 18, lineHeight: 24, color: Colors.onHero },
  heroLine: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 21, color: 'rgba(242,242,240,0.78)' },
  heroRule: { height: 1, backgroundColor: 'rgba(242,242,240,0.14)' },
  storeRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  storeName: { fontFamily: Fonts.bold, fontSize: 16, lineHeight: 22, color: Colors.onHero },
  saves: { fontFamily: Fonts.extrabold, fontSize: 15, color: Colors.lime },
  heroBtn: {
    height: 56,
    borderRadius: 999,
    backgroundColor: Colors.onHero,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    boxShadow: ShadowCta,
  },
  heroBtnText: { fontFamily: Fonts.bold, fontSize: 16, lineHeight: 20, color: Colors.ink },
  heroGhost: { height: 44, alignItems: 'center', justifyContent: 'center' },
  ghostRow: { flexDirection: 'row', alignItems: 'center' },
  ghostDivider: { width: 1, height: 18, backgroundColor: 'rgba(242,242,240,0.2)' },
  autoNote: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 14,
    borderRadius: 16,
    backgroundColor: 'rgba(228,255,107,0.1)',
  },
  autoNoteText: { flex: 1, fontFamily: Fonts.semibold, fontSize: 14, lineHeight: 20, color: Colors.onHero },
  heroGhostText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.onHero },
  stockedTitle: { fontFamily: Fonts.display, fontSize: 32, lineHeight: 38, letterSpacing: -0.6, color: Colors.onHero },
  week: { flexDirection: 'row' },
  weekDay: { flex: 1, alignItems: 'center', gap: 6 },
  weekInitial: { fontFamily: Fonts.bold, fontSize: 12, color: 'rgba(242,242,240,0.7)' },
  weekDot: { width: 8, height: 8, borderRadius: 4, marginVertical: 4, backgroundColor: 'rgba(242,242,240,0.18)' },
  weekCount: { fontFamily: Fonts.extrabold, fontSize: 13, lineHeight: 16, color: Colors.onHero },
  pending: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 18 },
  pendingAuto: { backgroundColor: Colors.lime },
  pendingTick: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.successBg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  notice: { width: 290, backgroundColor: Colors.card, borderRadius: 20, padding: 18, gap: 10, boxShadow: Shadow },
  noticeIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  noticeBody: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20, color: Colors.inkMuted },
  cardHead: { flexDirection: 'row', alignItems: 'baseline', justifyContent: 'space-between' },
  link: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.ink },
  goalLink: { fontSize: 14, textDecorationLine: 'underline', textDecorationColor: 'rgba(13,13,13,0.3)' },
  amountRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  amountBig: { fontFamily: Fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -0.9, color: Colors.ink },
  soonGrid: { flexDirection: 'row', gap: 12 },
  soon: { flex: 1, padding: 16, gap: 4 },
  errorBox: { backgroundColor: Colors.warnBg, borderRadius: 14, padding: 12 },
});
