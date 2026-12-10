import { ChevronLeft } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { useEffect } from 'react';
import Animated, {
  Easing,
  interpolate,
  interpolateColor,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Card, STROKE, T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { money, monthSavings } from '@/lib/haul';
import { useStore } from '@/lib/store';

/** Second segment of the savings bar. Darker than lime so it reads as a bar on white. */
export const OLIVE = '#6E8A1A';

/** Two-part progress bar: cheaper stores (ink), nothing wasted (olive), out of the goal. */
export function SavingsBar({
  store,
  waste,
  goal,
  height = 12,
}: {
  store: number;
  waste: number;
  goal: number;
  height?: number;
}) {
  const pct = (n: number) => `${Math.min(100, (n / Math.max(goal, 1)) * 100)}%` as const;
  return (
    <View
      accessibilityRole="progressbar"
      accessibilityLabel={`${money(store)} from cheaper stores and ${money(waste)} from nothing wasted, of a ${money(goal)} goal`}
      style={[styles.track, { height }]}>
      <View style={{ width: pct(store), backgroundColor: Colors.ink }} />
      {waste > 0 && <View style={{ width: pct(waste), backgroundColor: OLIVE, marginLeft: 2 }} />}
    </View>
  );
}

export function Legend({ color, label, value }: { color: string; label: string; value: string }) {
  return (
    <View style={styles.legend}>
      <View style={[styles.dot, { backgroundColor: color }]} />
      <T style={styles.legendLabel}>{label}</T>
      <T style={styles.legendValue}>{value}</T>
    </View>
  );
}

export type Rect = { x: number; y: number; w: number; h: number };

/**
 * "Saved with PanTree": the month's total, the goal, and each win.
 * Grows out of the savings card (`origin`, in the host's coordinates) to fill the
 * host (`host` size), and shrinks back into it on close.
 */
export function SavingsScreen({
  visible,
  onClose,
  onGoal,
  origin,
  host,
}: {
  visible: boolean;
  onClose: () => void;
  onGoal?: () => void;
  origin?: Rect | null;
  host: { w: number; h: number };
}) {
  if (!visible || host.w === 0) return null;
  return <Expanding onClose={onClose} onGoal={onGoal} origin={origin} host={host} />;
}

function Expanding({
  onClose,
  onGoal,
  origin,
  host,
}: {
  onClose: () => void;
  onGoal?: () => void;
  origin?: Rect | null;
  host: { w: number; h: number };
}) {
  const p = useSharedValue(0);
  const o = origin ?? { x: 0, y: host.h * 0.1, w: host.w, h: host.h * 0.8 };
  useEffect(() => {
    p.set(withTiming(1, { duration: 420, easing: Easing.out(Easing.cubic) }));
  }, [p]);
  const close = () => {
    p.set(
      withTiming(0, { duration: 320, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(onClose);
      }),
    );
  };

  // The frame moves from the card's rectangle to the whole screen.
  const frame = useAnimatedStyle(() => ({
    left: o.x * (1 - p.value),
    top: o.y * (1 - p.value),
    width: o.w + (host.w - o.w) * p.value,
    height: o.h + (host.h - o.h) * p.value,
    borderRadius: 20 * (1 - p.value),
    backgroundColor: interpolateColor(p.value, [0, 1], [Colors.card, Colors.bg]),
  }));
  // The screen stays put underneath and the frame reveals it, so nothing reflows mid-animation.
  const page = useAnimatedStyle(() => ({
    left: -o.x * (1 - p.value),
    top: -o.y * (1 - p.value),
    opacity: interpolate(p.value, [0.25, 0.8], [0, 1], 'clamp'),
  }));

  return (
    <Animated.View style={[styles.frame, frame]}>
      <Animated.View style={[{ position: 'absolute', width: host.w, height: host.h }, page]}>
        <Content onClose={close} onGoal={onGoal} />
      </Animated.View>
    </Animated.View>
  );
}

function Content({ onClose, onGoal }: { onClose: () => void; onGoal?: () => void }) {
  const { savings, goal } = useStore();
  const now = new Date();
  const m = monthSavings(savings, now);
  const month = now.toLocaleDateString('en-US', { month: 'long' }).toUpperCase();
  const left = Math.max(0, goal.amount - m.total);
  const wins = [...m.entries].sort((a, b) => b.amount - a.amount);
  return (
    <SafeAreaView style={styles.screen}>
      <ScrollView contentContainerStyle={styles.list}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Back"
          onPress={onClose}
          hitSlop={8}
          style={styles.back}>
          <ChevronLeft size={24} strokeWidth={STROKE} color={Colors.ink} />
        </Pressable>
        <View style={{ gap: 6 }}>
          <T variant="section">Saved in {month}</T>
          <T style={styles.big}>{money(m.total)}</T>
          <T style={styles.sub}>
            {left > 0
              ? `${money(left)} to go for your ${money(goal.amount)} goal.`
              : `You hit your ${money(goal.amount)} goal. Nice.`}
          </T>
        </View>
        <Card style={{ padding: 20, gap: 14 }}>
          <SavingsBar store={m.store} waste={m.waste} goal={goal.amount} height={14} />
          <View style={{ flexDirection: 'row', gap: 12 }}>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={styles.split}>{money(m.store)}</T>
              <Legend color={Colors.ink} label="Cheaper stores" value="" />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T style={styles.split}>{money(m.waste)}</T>
              <Legend color={OLIVE} label="Nothing wasted" value="" />
            </View>
          </View>
        </Card>
        {wins.length > 0 && (
          <View>
            <T variant="section" style={{ paddingBottom: 6 }}>
              Biggest wins this month
            </T>
            {wins.map((w, i) => (
              <View key={`${w.at}-${i}`} style={styles.win}>
                <View style={[styles.dot, { backgroundColor: w.kind === 'store' ? Colors.ink : OLIVE }]} />
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="label">{w.label}</T>
                  {!!w.detail && <T variant="small">{w.detail}</T>}
                </View>
                <T style={styles.amount}>{money(w.amount)}</T>
              </View>
            ))}
          </View>
        )}
        <View style={styles.allTime}>
          <T style={{ fontFamily: Fonts.medium, fontSize: 14 }}>All time</T>
          <T style={styles.amount}>{money(m.all)}</T>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  track: { borderRadius: 999, backgroundColor: 'rgba(13,13,13,0.08)', flexDirection: 'row', overflow: 'hidden' },
  legend: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { flex: 1, fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20, color: Colors.ink },
  legendValue: { fontFamily: Fonts.extrabold, fontSize: 14, lineHeight: 20, color: Colors.ink },
  frame: { position: 'absolute', zIndex: 50, overflow: 'hidden' },
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 60, gap: 24 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  edit: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.ink },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  big: { fontFamily: Fonts.display, fontSize: 56, lineHeight: 60, letterSpacing: -1.6, color: Colors.ink },
  sub: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 22, color: Colors.inkSoft },
  split: { fontFamily: Fonts.display, fontSize: 24, lineHeight: 28, color: Colors.ink },
  win: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  amount: { fontFamily: Fonts.extrabold, fontSize: 15, color: Colors.ink },
  allTime: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.fill,
  },
});
