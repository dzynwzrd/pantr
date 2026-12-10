import { Check, ChevronLeft, House, Minus, Plus } from 'lucide-react-native';
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, STROKE, T } from '@/components/ui';
import { Colors, Fonts, Shadow } from '@/constants/theme';
import { money, monthSpend } from '@/lib/haul';
import { useStore, type Goal } from '@/lib/store';

const DEFAULTS: Record<Goal['kind'], number> = { savings: 60, budget: 400 };
const STEP: Record<Goal['kind'], number> = { savings: 10, budget: 25 };

/** Pick a savings goal or a spending budget, and how much. Drawn inside the app, like the savings screen. */
// Mount it only while open ({open && <GoalScreen … />}) so it starts from the saved goal each time.
export function GoalScreen({ onClose }: { onClose: () => void }) {
  const { goal, setGoal, pantry } = useStore();
  const insets = useSafeAreaInsets();
  const [kind, setKind] = useState<Goal['kind']>(goal.kind);
  const [amount, setAmount] = useState(goal.amount);

  const step = STEP[kind];
  const picks = [amount - step * 2, amount, amount + step * 2].filter((n) => n > 0);
  const now = new Date();
  const last = [1, 2].map((m) => ({
    name: new Date(now.getFullYear(), now.getMonth() - m, 1).toLocaleDateString('en-US', { month: 'long' }),
    spent: monthSpend(pantry, m, now),
  }));
  const hasHistory = last.some((m) => m.spent > 0);
  const spentNow = monthSpend(pantry, 0, now);

  function pick(k: Goal['kind']) {
    if (k === kind) return;
    setKind(k);
    setAmount(k === goal.kind ? goal.amount : DEFAULTS[k]);
  }

  return (
    <Animated.View entering={SlideInRight.duration(260)} exiting={SlideOutRight.duration(200)} style={styles.layer}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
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
            <T style={styles.title}>Set a monthly goal</T>
            <T style={styles.sub}>Pick the one that matters more to you. Change it anytime.</T>
          </View>

          <View style={styles.kinds} accessibilityRole="radiogroup">
            {(
              [
                ['budget', 'Spending budget', 'Keep groceries under a set amount.'],
                ['savings', 'Savings goal', 'Aim to save a set amount with PanTree.'],
              ] as const
            ).map(([k, label, body]) => {
              const on = kind === k;
              return (
                <Pressable
                  key={k}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => pick(k)}
                  style={[styles.kind, on ? styles.kindOn : { boxShadow: Shadow }]}>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on && <Check size={14} strokeWidth={2.5} color={Colors.onLime} />}
                  </View>
                  <T variant="label">{label}</T>
                  <T variant="small">{body}</T>
                </Pressable>
              );
            })}
          </View>

          <Card style={{ padding: 20, gap: 16 }}>
            <T variant="section">{kind === 'budget' ? 'Groceries, each month' : 'Save each month'}</T>
            <View style={styles.stepper}>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Less"
                onPress={() => setAmount((a) => Math.max(step, a - step))}
                style={styles.round}>
                <Minus size={20} strokeWidth={2} color={Colors.ink} />
              </Pressable>
              <T style={styles.amount}>{money(amount)}</T>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="More"
                onPress={() => setAmount((a) => a + step)}
                style={styles.round}>
                <Plus size={20} strokeWidth={2} color={Colors.ink} />
              </Pressable>
            </View>
            <View style={styles.picks}>
              {picks.map((n) => (
                <Pressable
                  key={n}
                  accessibilityRole="button"
                  onPress={() => setAmount(n)}
                  style={[styles.chip, n === amount && styles.chipOn]}>
                  <T style={[styles.chipText, n === amount && { color: Colors.onPrimary }]}>{money(n)}</T>
                </Pressable>
              ))}
            </View>
            {kind === 'budget' && hasHistory && (
              <T style={styles.history}>
                You spent{' '}
                {last
                  .filter((m) => m.spent > 0)
                  .map((m) => `${money(m.spent)} in ${m.name}`)
                  .join(' and ')}
                .
              </T>
            )}
          </Card>

          <View style={styles.preview}>
            <House size={20} strokeWidth={STROKE} color={Colors.ink} />
            <T style={styles.previewText}>
              Home will show{' '}
              <T style={[styles.previewText, { fontFamily: Fonts.bold }]}>
                {kind === 'budget'
                  ? `${money(spentNow)} of ${money(amount)} spent`
                  : `your savings toward ${money(amount)}`}
              </T>
              {kind === 'budget' ? ', and I’ll say if a haul keeps you under.' : ', with every win I find.'}
            </T>
          </View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
          <Button
            title="Save Goal"
            onPress={() => {
              setGoal({ kind, amount });
              onClose();
            }}
          />
          <Button title="Not Now" kind="ghost" onPress={onClose} />
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 60, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 40, gap: 24 },
  back: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  title: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.7, color: Colors.ink },
  sub: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 22, color: Colors.inkSoft },
  kinds: { flexDirection: 'row', gap: 12 },
  kind: { flex: 1, borderRadius: 20, backgroundColor: Colors.card, padding: 16, gap: 8 },
  kindOn: { borderWidth: 2, borderColor: Colors.ink, padding: 14 },
  radio: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(13,13,13,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOn: { backgroundColor: Colors.lime, borderColor: Colors.ink },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: {
    fontFamily: Fonts.display,
    fontSize: 56,
    lineHeight: 60,
    letterSpacing: -1.6,
    color: Colors.ink,
    fontVariant: ['tabular-nums'],
  },
  picks: { flexDirection: 'row', gap: 8, justifyContent: 'center' },
  chip: {
    height: 36,
    paddingHorizontal: 16,
    borderRadius: 999,
    backgroundColor: Colors.fill,
    justifyContent: 'center',
  },
  chipOn: { backgroundColor: Colors.primary },
  chipText: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.ink },
  history: { fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20, color: Colors.inkSoft, textAlign: 'center' },
  preview: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
    borderRadius: 16,
    backgroundColor: Colors.fill,
  },
  previewText: { flex: 1, fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20, color: Colors.ink },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 4, backgroundColor: Colors.bg },
});
