import { router } from 'expo-router';
import {
  Camera,
  Check,
  ChevronLeft,
  Image as ImageIcon,
  ListChecks,
  Lock,
  Mail,
  Minus,
  Plus,
  ScanLine,
  ShoppingBasket,
  Sparkles,
  Tag,
  TrendingUp,
} from 'lucide-react-native';
import { useEffect, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, {
  Easing,
  FadeIn,
  FadeInLeft,
  FadeInRight,
  useAnimatedStyle,
  useSharedValue,
  withTiming,
} from 'react-native-reanimated';
import { scheduleOnRN } from 'react-native-worklets';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { PREF_ICONS } from '@/components/pref-icons';
import { StoreLogo } from '@/components/store-logo';
import { Button, STROKE, T, Toggle, type IconType } from '@/components/ui';
import { Colors, Fonts, Shadow } from '@/constants/theme';
import { money } from '@/lib/haul';
import { retailer } from '@/lib/retailers';
import { DEFAULT_NOTIFY, PREFERENCE_OPTIONS, useStore, type Goal, type NotifyPrefs } from '@/lib/store';

/** Steps after Welcome. The progress bar counts these. */
const STEPS = 6;

/**
 * First run, in Pantr's voice: welcome, name, receipt sources, diet, goal,
 * notifications, first receipt. Every step can be skipped. Drawn over the whole
 * app until it's done.
 */
export function Onboarding() {
  const store = useStore();
  const insets = useSafeAreaInsets();
  const [step, setStep] = useState(0);
  // Which way the last move went, so content slides in from the right side.
  const [dir, setDir] = useState<1 | -1>(1);
  // Welcome stays mounted as a curtain until it has lifted away.
  const [curtain, setCurtain] = useState(true);
  const lift = useSharedValue(0);
  const fade = useSharedValue(1);
  const [height, setHeight] = useState(800);
  const [name, setName] = useState(store.name ?? '');
  const [email, setEmail] = useState(true);
  const [stores, setStores] = useState(true);
  const [reminders, setReminders] = useState(false);
  const [goal, setGoal] = useState<Goal>({ kind: 'budget', amount: 400 });
  const [notify, setNotify] = useState<NotifyPrefs>(store.notify ?? DEFAULT_NOTIFY);

  const next = () => {
    setDir(1);
    setStep((s) => s + 1);
  };
  const back = () => {
    setDir(-1);
    setStep((s) => Math.max(1, s - 1));
  };

  /** Lift the welcome away like a curtain, revealing step 1 underneath. */
  function start() {
    setDir(1);
    setStep(1);
    lift.set(
      withTiming(1, { duration: 520, easing: Easing.inOut(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(setCurtain, false);
      }),
    );
  }

  const curtainStyle = useAnimatedStyle(() => ({
    transform: [{ translateY: -lift.get() * height }],
    borderBottomLeftRadius: 40 * lift.get(),
    borderBottomRightRadius: 40 * lift.get(),
  }));
  const layerStyle = useAnimatedStyle(() => ({ opacity: fade.get() }));

  /** Save what they picked (skipped steps keep the defaults) and land on Home. */
  function finish(action?: 'camera' | 'upload' | 'sample') {
    fade.set(
      withTiming(0, { duration: 280, easing: Easing.out(Easing.cubic) }, (done) => {
        if (done) scheduleOnRN(commit, action);
      }),
    );
  }

  function commit(action?: 'camera' | 'upload' | 'sample') {
    if (name.trim()) store.setName(name.trim());
    store.setSources({ email, reminders });
    if (stores && !store.connected.includes('kroger')) store.toggleConnected('kroger');
    store.setNotify(notify);
    store.setOnboarded(true);
    router.navigate(action ? { pathname: '/', params: { action } } : '/');
  }

  let title = '';
  let sub = '';
  let body: ReactNode = null;
  let primary = 'Continue';
  let ghost: string | undefined;
  let onPrimary = next;

  switch (step) {
    case 1:
      title = 'What should I call you?';
      sub = 'So I’m not stuck saying “hey you” every morning.';
      body = (
        <View style={{ gap: 20 }}>
          <View style={{ gap: 8 }}>
            <T variant="section">Your name</T>
            <TextInput
              value={name}
              onChangeText={setName}
              placeholder="Your name"
              placeholderTextColor={Colors.inkMuted}
              autoCapitalize="words"
              returnKeyType="next"
              onSubmitEditing={next}
              style={styles.input}
            />
          </View>
          <View style={styles.card}>
            <T variant="section">How I’ll say hi</T>
            <T style={styles.previewHi}>Good morning{name.trim() ? `, ${name.trim()}` : ''}</T>
          </View>
        </View>
      );
      break;
    case 2:
      title = 'How should groceries reach me?';
      sub = 'The more I hear on my own, the less receipt-wrangling for you. Pick any.';
      body = (
        <View style={{ gap: 16 }}>
          <View style={[styles.card, { padding: 0, gap: 0 }]}>
            <Choice
              icon={Mail}
              title="Forward order emails"
              body="You get a private inbox. I read the groceries, toss the rest."
              on={email}
              onPress={() => setEmail((v) => !v)}
            />
            <Choice
              icon={ShoppingBasket}
              title="Connect a store"
              body="When an order goes through, I tick it off. Zero scanning."
              on={stores}
              onPress={() => setStores((v) => !v)}
              extra={
                <View style={{ flexDirection: 'row', gap: 6, paddingTop: 6 }}>
                  {(['kroger', 'walmart', 'walgreens', 'instacart'] as const).map((id) => (
                    <StoreLogo key={id} r={retailer(id)} size={22} />
                  ))}
                </View>
              }
            />
            <Choice
              icon={ListChecks}
              title="Sync a Reminders list"
              body="Jot it in Reminders, I’ll slip it into the haul."
              on={reminders}
              onPress={() => setReminders((v) => !v)}
            />
          </View>
          <View style={styles.note}>
            <ScanLine size={18} strokeWidth={STROKE} color={Colors.inkMuted} />
            <T variant="small" style={{ flex: 1 }}>
              Old-school paper receipt? Just scan it. Always works.
            </T>
          </View>
        </View>
      );
      break;
    case 3:
      title = 'Anything I should watch out for?';
      sub = 'Tell me once and I’ll catch it before it sneaks into your cart.';
      body = (
        <View style={{ gap: 16 }}>
          <View style={styles.dietGrid}>
            {PREFERENCE_OPTIONS.map((pref) => {
              const on = store.preferences.includes(pref);
              const Icon = PREF_ICONS[pref];
              return (
                <Pressable
                  key={pref}
                  accessibilityRole="switch"
                  accessibilityState={{ checked: on }}
                  onPress={() => store.togglePreference(pref)}
                  style={[styles.diet, on ? styles.dietOn : { boxShadow: Shadow }]}>
                  {Icon && <Icon size={20} strokeWidth={STROKE} color={on ? Colors.lime : Colors.ink} />}
                  <T style={[styles.dietText, on && { color: Colors.onPrimary }]}>{pref}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.note}>
            <Lock size={16} strokeWidth={STROKE} color={Colors.inkMuted} />
            <T variant="small" style={{ flex: 1 }}>
              This stays between us. I never guess health stuff from your shopping.
            </T>
          </View>
        </View>
      );
      break;
    case 4: {
      title = 'Want a monthly goal?';
      sub = 'I’ll keep score so you don’t have to. No judgment, just numbers.';
      primary = 'Set Goal';
      ghost = 'Not Now';
      onPrimary = () => {
        store.setGoal(goal);
        next();
      };
      const step$ = goal.kind === 'budget' ? 25 : 10;
      body = (
        <View style={{ gap: 16 }}>
          <View style={{ flexDirection: 'row', gap: 12 }}>
            {(
              [
                ['budget', 'Spending budget', 'Keep the grocery bill in check.', 400],
                ['savings', 'Savings goal', 'Let me find you money back.', 60],
              ] as const
            ).map(([kind, label, text, amount]) => {
              const on = goal.kind === kind;
              return (
                <Pressable
                  key={kind}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => !on && setGoal({ kind, amount })}
                  style={[styles.kind, on ? styles.kindOn : { boxShadow: Shadow }]}>
                  <View style={[styles.radio, on && styles.radioOn]}>
                    {on && <Check size={14} strokeWidth={2.5} color={Colors.onLime} />}
                  </View>
                  <T variant="label">{label}</T>
                  <T variant="small">{text}</T>
                </Pressable>
              );
            })}
          </View>
          <View style={[styles.card, styles.stepper]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Less"
              onPress={() => setGoal((g) => ({ ...g, amount: Math.max(step$, g.amount - step$) }))}
              style={styles.round}>
              <Minus size={20} strokeWidth={2} color={Colors.ink} />
            </Pressable>
            <View style={{ alignItems: 'center' }}>
              <T style={styles.amount}>{money(goal.amount)}</T>
              <T variant="small">{goal.kind === 'budget' ? 'a month on groceries' : 'saved a month'}</T>
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="More"
              onPress={() => setGoal((g) => ({ ...g, amount: g.amount + step$ }))}
              style={styles.round}>
              <Plus size={20} strokeWidth={2} color={Colors.ink} />
            </Pressable>
          </View>
        </View>
      );
      break;
    }
    case 5: {
      title = 'How should I keep you posted?';
      sub = 'One nudge a day, tops. You won’t even need to open the app.';
      const rows: [keyof NotifyPrefs, string, string][] = [
        ['haul', 'Haul ready', 'Send it to your cart right from the ping'],
        ['checkout', 'Checkout reminders', 'Your cart’s getting lonely'],
        ['runout', 'Run-out heads-ups', 'A day before the milk runs dry'],
        ['receipts', 'Receipts that came in', '“Walmart receipt’s in, all sorted.”'],
        ['savings', 'Savings and budget', 'Victory laps and gentle nudges'],
      ];
      body = (
        <View style={{ gap: 16 }}>
          <View style={[styles.card, { padding: 0, gap: 0 }]}>
            {rows.map(([key, label, text], i) => (
              <View key={key} style={[styles.notifyRow, i > 0 && styles.divider]}>
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="label">{label}</T>
                  <T variant="small">{text}</T>
                </View>
                <Toggle
                  value={notify[key]}
                  onValueChange={(v) => setNotify((n) => ({ ...n, [key]: v }))}
                  accessibilityLabel={label}
                />
              </View>
            ))}
          </View>
          <View style={styles.quiet}>
            <T style={{ fontFamily: Fonts.medium, fontSize: 14, color: Colors.ink }}>Quiet hours</T>
            <T style={{ fontFamily: Fonts.bold, fontSize: 14, color: Colors.ink }}>9 PM – 8 AM</T>
          </View>
          <T variant="small" style={{ paddingHorizontal: 4 }}>
            I’ll ask your phone’s permission when your first haul’s ready.
          </T>
        </View>
      );
      break;
    }
    default:
      title = 'Let’s start with a receipt.';
      sub = 'Got one crumpled in a bag somewhere? Snap it and I’ll take it from there.';
      body = <ReceiptDoodle />;
  }

  const last = step >= STEPS;
  const shown = Math.max(1, step);
  const enter = (delay: number) =>
    (dir === 1 ? FadeInRight : FadeInLeft)
      .duration(320)
      .delay(delay + (step === 1 && dir === 1 ? 220 : 0))
      .easing(Easing.out(Easing.cubic));

  const welcome = curtain ? (
    <Animated.View style={[styles.layer, styles.curtain, curtainStyle]} pointerEvents={step === 0 ? 'auto' : 'none'}>
      <SafeAreaView style={{ flex: 1 }}>
        <View style={styles.welcome}>
          <View style={styles.mark}>
            <T style={styles.markText}>P</T>
          </View>
          <T style={styles.hello}>
            Hi, I’m <T style={[styles.hello, { color: Colors.lime }]}>Pantr.</T>
          </T>
          <T style={styles.welcomeSub}>
            I keep tabs on your kitchen, so you never stand in an aisle going “wait, do we have eggs?”
          </T>
          <View style={{ gap: 16, paddingTop: 8 }}>
            {(
              [
                [TrendingUp, 'I notice how fast you go through stuff'],
                [ShoppingBasket, 'I build your haul before the milk runs dry'],
                [Tag, 'I sniff out the cheaper store'],
              ] as [IconType, string][]
            ).map(([Icon, text]) => (
              <View key={text} style={styles.promise}>
                <Icon size={20} strokeWidth={STROKE} color={Colors.lime} />
                <T style={styles.promiseText}>{text}</T>
              </View>
            ))}
          </View>
        </View>
        <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
          <Pressable accessibilityRole="button" onPress={start} style={styles.lightBtn}>
            <T style={styles.lightBtnText}>Get Started</T>
          </Pressable>
          <T style={styles.fine}>Takes a minute. Skip whatever you like.</T>
        </View>
      </SafeAreaView>
    </Animated.View>
  ) : null;

  return (
    <Animated.View style={[styles.layer, layerStyle]} onLayout={(e) => setHeight(e.nativeEvent.layout.height)}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={styles.top}>
          {step > 1 ? (
            <Pressable accessibilityRole="button" accessibilityLabel="Back" onPress={back} hitSlop={10}>
              <ChevronLeft size={24} strokeWidth={STROKE} color={Colors.ink} />
            </Pressable>
          ) : null}
          <View style={styles.bars} accessibilityRole="progressbar" accessibilityLabel={`Step ${shown} of ${STEPS}`}>
            {Array.from({ length: STEPS }, (_, i) => (
              <Bar key={i} on={i < shown} />
            ))}
          </View>
          {!last && (
            <Pressable accessibilityRole="button" onPress={next} hitSlop={10}>
              <T style={styles.skip}>Skip</T>
            </Pressable>
          )}
        </View>
        <ScrollView key={shown} contentContainerStyle={styles.body} keyboardShouldPersistTaps="handled">
          <View style={{ gap: 28 }}>
            <Animated.View entering={enter(0)} style={{ gap: 8 }}>
              <T style={styles.title}>{title}</T>
              <T style={styles.sub}>{sub}</T>
            </Animated.View>
            <Animated.View entering={enter(70)}>{body}</Animated.View>
          </View>
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
          {last ? (
            <Animated.View key="last" entering={FadeIn.duration(260).delay(120)} style={{ gap: 10 }}>
              <Button icon={Camera} title="Scan a Receipt" onPress={() => finish('camera')} />
              <Button icon={ImageIcon} title="Upload a Screenshot" kind="secondary" onPress={() => finish('upload')} />
              <Button icon={Sparkles} title="Try a Sample Receipt" kind="ghost" onPress={() => finish('sample')} />
            </Animated.View>
          ) : (
            <>
              <Button title={primary} onPress={onPrimary} />
              {ghost && <Button title={ghost} kind="ghost" onPress={next} />}
            </>
          )}
        </View>
      </SafeAreaView>
      {welcome}
    </Animated.View>
  );
}

/** One progress segment; the ink fill grows in rather than snapping. */
function Bar({ on }: { on: boolean }) {
  const p = useSharedValue(on ? 1 : 0);
  useEffect(() => {
    p.set(withTiming(on ? 1 : 0, { duration: 360, easing: Easing.out(Easing.cubic) }));
  }, [on, p]);
  const fill = useAnimatedStyle(() => ({ width: `${p.get() * 100}%` }));
  return (
    <View style={styles.bar}>
      <Animated.View style={[styles.barFill, fill]} />
    </View>
  );
}

function Choice({
  icon: Icon,
  title,
  body,
  on,
  onPress,
  extra,
}: {
  icon: IconType;
  title: string;
  body: string;
  on: boolean;
  onPress: () => void;
  extra?: ReactNode;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.choice, title !== 'Forward order emails' && styles.divider]}>
      <View style={styles.choiceIcon}>
        <Icon size={20} strokeWidth={STROKE} color={Colors.ink} />
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label">{title}</T>
        <T variant="small">{body}</T>
        {extra}
      </View>
      <View style={[styles.radio, on && styles.radioOn]}>
        {on && <Check size={14} strokeWidth={2.5} color={Colors.onLime} />}
      </View>
    </Pressable>
  );
}

/** A little tilted receipt, one line highlighted in lime. */
function ReceiptDoodle() {
  const line = (w: `${number}%`, lime = false) => (
    <View style={styles.rRow}>
      <View style={[styles.rBar, { width: w }, lime && { backgroundColor: Colors.lime }]} />
      <View style={[styles.rBar, { width: '18%' }]} />
    </View>
  );
  return (
    <View style={styles.receipt} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      <View
        style={[styles.rBar, { width: '60%', height: 10, alignSelf: 'center', backgroundColor: 'rgba(13,13,13,0.18)' }]}
      />
      <View style={styles.rRule} />
      {line('55%')}
      {line('45%', true)}
      {line('62%')}
      {line('38%')}
      <View style={styles.rRule} />
      <View style={styles.rRow}>
        <View style={[styles.rBar, { width: '30%', height: 10, backgroundColor: 'rgba(13,13,13,0.3)' }]} />
        <View style={[styles.rBar, { width: '24%', height: 10, backgroundColor: 'rgba(13,13,13,0.3)' }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 100, backgroundColor: Colors.bg },
  curtain: { backgroundColor: Colors.hero, zIndex: 2 },
  welcome: { flex: 1, paddingHorizontal: 28, paddingTop: 72, gap: 28 },
  mark: {
    width: 56,
    height: 56,
    borderRadius: 18,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontFamily: Fonts.display, fontSize: 30, lineHeight: 36, color: Colors.onLime },
  hello: { fontFamily: Fonts.display, fontSize: 52, lineHeight: 54, letterSpacing: -1.5, color: Colors.onHero },
  welcomeSub: { fontFamily: Fonts.medium, fontSize: 18, lineHeight: 26, color: 'rgba(242,242,240,0.82)' },
  promise: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  promiseText: { fontFamily: Fonts.semibold, fontSize: 16, lineHeight: 22, color: Colors.onHero },
  lightBtn: {
    height: 56,
    borderRadius: 999,
    backgroundColor: Colors.onHero,
    alignItems: 'center',
    justifyContent: 'center',
  },
  lightBtnText: { fontFamily: Fonts.bold, fontSize: 16, color: Colors.ink },
  fine: {
    textAlign: 'center',
    paddingVertical: 14,
    fontFamily: Fonts.medium,
    fontSize: 13,
    color: 'rgba(242,242,240,0.7)',
  },
  top: { flexDirection: 'row', alignItems: 'center', gap: 16, paddingHorizontal: 20, paddingTop: 16, minHeight: 60 },
  bars: { flex: 1, flexDirection: 'row', gap: 6 },
  bar: { flex: 1, height: 4, borderRadius: 2, backgroundColor: 'rgba(13,13,13,0.12)', overflow: 'hidden' },
  barFill: { height: 4, borderRadius: 2, backgroundColor: Colors.ink },
  skip: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.ink },
  body: { padding: 20, paddingTop: 12, paddingBottom: 24 },
  title: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.7, color: Colors.ink },
  sub: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 22, color: Colors.inkSoft },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 4 },
  card: { backgroundColor: Colors.card, borderRadius: 20, padding: 18, gap: 6, boxShadow: Shadow },
  input: {
    height: 56,
    paddingHorizontal: 18,
    borderRadius: 16,
    backgroundColor: Colors.card,
    borderWidth: 2,
    borderColor: Colors.ink,
    fontFamily: Fonts.semibold,
    fontSize: 18,
    color: Colors.ink,
  },
  previewHi: { fontFamily: Fonts.displaySemi, fontSize: 26, lineHeight: 30, letterSpacing: -0.5, color: Colors.ink },
  choice: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16 },
  choiceIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: { borderTopWidth: 1, borderTopColor: Colors.border },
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
  note: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 4 },
  dietGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  diet: {
    width: '48%',
    flexGrow: 1,
    height: 56,
    borderRadius: 16,
    backgroundColor: Colors.card,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
  },
  dietOn: { backgroundColor: Colors.primary },
  dietText: { fontFamily: Fonts.bold, fontSize: 15, color: Colors.ink },
  kind: { flex: 1, borderRadius: 20, backgroundColor: Colors.card, padding: 16, gap: 8 },
  kindOn: { borderWidth: 2, borderColor: Colors.ink, padding: 14 },
  stepper: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  amount: { fontFamily: Fonts.display, fontSize: 44, lineHeight: 48, letterSpacing: -0.9, color: Colors.ink },
  notifyRow: { flexDirection: 'row', alignItems: 'center', gap: 14, paddingHorizontal: 16, paddingVertical: 14 },
  quiet: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  receipt: {
    alignSelf: 'center',
    width: 200,
    backgroundColor: Colors.card,
    borderRadius: 6,
    padding: 18,
    paddingTop: 20,
    paddingBottom: 24,
    gap: 10,
    boxShadow: '0 10px 24px rgba(13,13,13,0.10)',
    transform: [{ rotate: '-3deg' }],
    marginTop: 12,
  },
  rRow: { flexDirection: 'row', justifyContent: 'space-between' },
  rBar: { height: 8, borderRadius: 3, backgroundColor: 'rgba(13,13,13,0.12)' },
  rRule: { height: 1, backgroundColor: Colors.border, marginVertical: 4 },
});
