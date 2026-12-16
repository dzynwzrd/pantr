import { Check, ChevronLeft, CreditCard, Hand, ShieldCheck } from 'lucide-react-native';
import { useEffect, useState, type ComponentType } from 'react';
import { AppState, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import Animated, { SlideInRight, SlideOutRight } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreLogo } from '@/components/store-logo';
import { Button, Card, STROKE, T, Toggle } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { autoStatus, DAYS, nextSend, type Autopilot } from '@/lib/autopilot';
import { buildHaul, money } from '@/lib/haul';
import { retailer } from '@/lib/retailers';
import { useStore } from '@/lib/store';

/**
 * Runs Autopilot in the background of the app: schedules the haul when it's inside the
 * rules, and sends it once that time has passed. Renders nothing.
 */
export function AutopilotRunner() {
  const { ready, pantry, connected, sentHaul, autopilot, autoPlan, setAutoPlan, autoSend } = useStore();
  // Re-check every minute and whenever the app comes back to the front.
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTick((t) => t + 1), 60_000);
    const sub = AppState.addEventListener('change', (s) => s === 'active' && setTick((t) => t + 1));
    return () => {
      clearInterval(id);
      sub.remove();
    };
  }, []);

  useEffect(() => {
    if (!ready) return;
    const now = new Date();
    const haul = buildHaul(pantry, connected, sentHaul, now);
    const status = autoStatus(autopilot, haul, connected);
    if (status !== 'scheduled' || !haul) {
      // Off, nothing to send, or outside the rules: nothing goes out on its own.
      if (autoPlan && status === 'off') setAutoPlan(undefined);
      return;
    }
    if (!autoPlan) {
      setAutoPlan({ at: nextSend(autopilot.day, now).toISOString() });
      return;
    }
    if (new Date(autoPlan.at).getTime() <= now.getTime()) {
      // Dated at its scheduled time: if the app was closed then, it still went out "Thursday at 9am".
      autoSend({
        at: autoPlan.at,
        retailer: haul.retailer.id,
        ids: haul.rows.map(({ item }) => item.id),
        total: haul.total,
        savings: haul.savings,
      });
    }
  }, [ready, pantry, connected, sentHaul, autopilot, autoPlan, setAutoPlan, autoSend, tick]);

  return null;
}

const CAPS = [40, 60, 80, 100];
const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
// Monday-first, the way a week reads.
const ORDER = [1, 2, 3, 4, 5, 6, 0];

const RULES: { icon: ComponentType<{ size?: number; strokeWidth?: number; color?: string }>; text: string }[] = [
  { icon: CreditCard, text: 'I only fill your cart. You always check out yourself.' },
  { icon: Hand, text: 'Over your cap, or a store that isn’t connected? I wait and ask.' },
  { icon: ShieldCheck, text: 'Skip any week from Home, or send early.' },
];

/** Autopilot rules. Mount only while open so it starts from the saved settings. */
export function AutopilotScreen({ onClose }: { onClose: () => void }) {
  const { autopilot, setAutopilot, connected } = useStore();
  const insets = useSafeAreaInsets();
  const [draft, setDraft] = useState<Autopilot>(autopilot);
  const set = (patch: Partial<Autopilot>) => setDraft((d) => ({ ...d, ...patch }));
  const stores = connected.map(retailer);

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
            <T style={styles.title}>Autopilot</T>
            <T style={styles.sub}>
              Let me send your haul to your cart on a set day, so restocking happens without you lifting a finger.
            </T>
          </View>

          <Card style={styles.toggleRow}>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">Send my haul automatically</T>
              <T variant="small">{draft.on ? 'On. I’ll handle it.' : 'Off. You tap Send yourself.'}</T>
            </View>
            <Toggle value={draft.on} onValueChange={(on) => set({ on })} accessibilityLabel="Autopilot" />
          </Card>

          <Animated.View
            style={{ gap: 24, opacity: draft.on ? 1 : 0.4, transitionProperty: 'opacity', transitionDuration: 260 }}
            pointerEvents={draft.on ? 'auto' : 'none'}>
            <Card style={{ padding: 20, gap: 14 }}>
              <T variant="section">Send day</T>
              <View style={styles.days} accessibilityRole="radiogroup">
                {ORDER.map((d) => {
                  const on = draft.day === d;
                  return (
                    <Pressable
                      key={d}
                      accessibilityRole="radio"
                      accessibilityLabel={DAYS[d]}
                      accessibilityState={{ checked: on }}
                      onPress={() => set({ day: d })}
                      style={[styles.day, on && styles.dayOn]}>
                      <T style={[styles.dayText, on && { color: Colors.onPrimary }]}>{SHORT[d]}</T>
                    </Pressable>
                  );
                })}
              </View>
              <T variant="small">Every {DAYS[draft.day]} at 9am, if there’s anything to restock.</T>
            </Card>

            <Card style={{ padding: 20, gap: 14 }}>
              <T variant="section">Spend up to</T>
              <View style={styles.caps}>
                {CAPS.map((c) => {
                  const on = draft.cap === c;
                  return (
                    <Pressable
                      key={c}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: on }}
                      onPress={() => set({ cap: c })}
                      style={[styles.cap, on && styles.dayOn]}>
                      <T style={[styles.capText, on && { color: Colors.onPrimary }]}>{money(c)}</T>
                    </Pressable>
                  );
                })}
              </View>
              <T variant="small">Per haul. Anything more and I’ll check with you first.</T>
            </Card>

            <Card style={{ padding: 20, gap: 14 }}>
              <T variant="section">Sends to</T>
              {stores.length > 0 ? (
                <View style={styles.storeRow}>
                  {stores.map((r) => (
                    <View key={r.id} style={styles.store}>
                      <StoreLogo r={r} size={28} />
                      <T variant="label">{r.name}</T>
                    </View>
                  ))}
                </View>
              ) : (
                <T variant="small">No stores connected yet. Connect one below in Account and I can start.</T>
              )}
            </Card>
          </Animated.View>

          <View style={styles.rules}>
            {RULES.map(({ icon: Icon, text }) => (
              <View key={text} style={styles.rule}>
                <Icon size={20} strokeWidth={STROKE} color={Colors.ink} />
                <T style={styles.ruleText}>{text}</T>
              </View>
            ))}
          </View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
          <Button
            icon={draft.on ? Check : undefined}
            title={draft.on ? 'Turn On Autopilot' : 'Save'}
            onPress={() => {
              setAutopilot(draft);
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
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 16, padding: 18 },
  days: { flexDirection: 'row', justifyContent: 'space-between' },
  day: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayOn: { backgroundColor: Colors.primary },
  dayText: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.ink },
  caps: { flexDirection: 'row', gap: 8 },
  cap: {
    flex: 1,
    height: 44,
    borderRadius: 999,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  capText: { fontFamily: Fonts.bold, fontSize: 14, color: Colors.ink },
  storeRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 16 },
  store: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  rules: { gap: 14, padding: 16, borderRadius: 16, backgroundColor: Colors.fill },
  rule: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  ruleText: { flex: 1, fontFamily: Fonts.medium, fontSize: 14, lineHeight: 20, color: Colors.ink },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 4, backgroundColor: Colors.bg },
});
