import { useEffect, useState } from 'react';
import { Alert, Image, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import {
  Check,
  ChevronRight,
  ClipboardList,
  Plane,
  Eraser,
  FastForward,
  Lock,
  Plus,
  RotateCcw,
  Target,
  Trash2,
} from 'lucide-react-native';

import { AutopilotScreen } from '@/components/autopilot';
import { GoalScreen } from '@/components/goal-screen';
import { ListImport } from '@/components/list-import';
import { PREF_ICONS } from '@/components/pref-icons';
import { Button, Card, Pill, STROKE, T, Toggle } from '@/components/ui';
import { Colors, Fonts, Shadow } from '@/constants/theme';
import { LOGO_FILLS_TILE, RETAILER_LOGOS } from '@/lib/retailer-logos';
import { DAYS } from '@/lib/autopilot';
import { money, monthSpend } from '@/lib/haul';
import { RETAILERS } from '@/lib/retailers';
import { PREFERENCE_OPTIONS, useStore } from '@/lib/store';

export default function ProfileScreen() {
  const {
    preferences,
    togglePreference,
    clearPantry,
    pantry,
    name,
    setName,
    connected,
    toggleConnected,
    timeTravel,
    goal,
    autopilot,
    setScanBusy,
    setOnboarded,
    resetAll,
  } = useStore();
  const [goalOpen, setGoalOpen] = useState(false);
  const [autoOpen, setAutoOpen] = useState(false);
  const [listOpen, setListOpen] = useState(false);
  const [wipeArmed, setWipeArmed] = useState(false);
  // The floating nav steps aside while the goal or list screen is up.
  const overlay = goalOpen || listOpen || autoOpen;
  useEffect(() => {
    if (overlay) {
      setScanBusy(true);
      return () => setScanBusy(false);
    }
  }, [overlay, setScanBusy]);

  function confirmClear() {
    Alert.alert('Clear pantry?', 'This removes every item and its purchase history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearPantry },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <T variant="title">Account</T>

        <View style={{ gap: 8 }}>
          <T variant="label">Your name</T>
          <TextInput
            value={name ?? ''}
            onChangeText={setName}
            placeholder="So Pantr can greet you"
            placeholderTextColor={Colors.inkMuted}
            autoCapitalize="words"
            autoComplete="given-name"
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel="Your name"
          />
        </View>

        <View style={styles.sectionHead}>
          <T variant="label">Dietary preferences</T>
          <Pill>Optional</Pill>
        </View>
        <Card style={{ padding: 0, gap: 0 }}>
          {PREFERENCE_OPTIONS.map((pref, i) => (
            <View key={pref} style={[styles.row, i > 0 && styles.divider]}>
              <View style={styles.prefLabel}>
                {(() => {
                  const Icon = PREF_ICONS[pref];
                  return Icon ? <Icon size={20} strokeWidth={STROKE} color={Colors.ink} /> : null;
                })()}
                <T>{pref}</T>
              </View>
              <Toggle
                value={preferences.includes(pref)}
                onValueChange={() => togglePreference(pref)}
                accessibilityLabel={pref}
              />
            </View>
          ))}
        </Card>
        <View style={styles.note}>
          <Lock size={16} strokeWidth={STROKE} color={Colors.inkMuted} style={{ marginTop: 2 }} />
          <T variant="small" style={{ flex: 1 }}>
            Only you see this. Pantr uses it to flag conflicting items before your cart goes out, and never guesses
            health details from your purchases.
          </T>
        </View>

        <T variant="section" style={styles.section}>
          Monthly goal
        </T>
        <Pressable accessibilityRole="button" onPress={() => setGoalOpen(true)}>
          <Card style={styles.goalRow}>
            <View style={styles.goalIcon}>
              <Target size={20} strokeWidth={STROKE} color={Colors.onLime} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">
                {goal.kind === 'budget'
                  ? `Spend under ${money(goal.amount)} a month`
                  : `Save ${money(goal.amount)} a month`}
              </T>
              <T variant="small">
                {goal.kind === 'budget'
                  ? `${money(monthSpend(pantry))} spent so far this month`
                  : 'Tracked on Home with every saving I find'}
              </T>
            </View>
            <ChevronRight size={20} strokeWidth={STROKE} color={Colors.inkMuted} />
          </Card>
        </Pressable>

        <T variant="section" style={styles.section}>
          Autopilot
        </T>
        <Pressable accessibilityRole="button" onPress={() => setAutoOpen(true)}>
          <Card style={styles.goalRow}>
            <View style={styles.goalIcon}>
              <Plane size={20} strokeWidth={STROKE} color={Colors.onLime} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">
                {autopilot.on ? `On · ${DAYS[autopilot.day]}s at 9am` : 'Let me send your haul for you'}
              </T>
              <T variant="small">
                {autopilot.on
                  ? `Up to ${money(autopilot.cap)} a haul. I ask before anything more.`
                  : 'Off. Pick a day and a cap, and I’ll restock on my own.'}
              </T>
            </View>
            <ChevronRight size={20} strokeWidth={STROKE} color={Colors.inkMuted} />
          </Card>
        </Pressable>

        <T variant="section" style={styles.section}>
          Lists
        </T>
        <Pressable accessibilityRole="button" onPress={() => setListOpen(true)}>
          <Card style={styles.goalRow}>
            <View style={styles.goalIcon}>
              <ClipboardList size={20} strokeWidth={STROKE} color={Colors.onLime} />
            </View>
            <View style={{ flex: 1, gap: 2 }}>
              <T variant="label">Paste a grocery list</T>
              <T variant="small">From Notes, a text, a napkin. I’ll sort it into your next haul.</T>
            </View>
            <ChevronRight size={20} strokeWidth={STROKE} color={Colors.inkMuted} />
          </Card>
        </Pressable>

        <View style={styles.sectionHead}>
          <T variant="label">Connected stores</T>
          <T variant="small">
            {connected.length} of {RETAILERS.length}
          </T>
        </View>
        <Card style={{ padding: 0, gap: 0 }}>
          {RETAILERS.map((r, i) => {
            const on = connected.includes(r.id);
            return (
              <View key={r.id} style={[styles.storeRow, i > 0 && styles.divider]}>
                {RETAILER_LOGOS[r.id] ? (
                  <View style={[styles.mono, !LOGO_FILLS_TILE[r.id] && styles.logoTile]}>
                    <Image
                      source={RETAILER_LOGOS[r.id]}
                      style={LOGO_FILLS_TILE[r.id] ? styles.logoFill : styles.logo}
                      resizeMode="contain"
                      accessibilityLabel={`${r.name} logo`}
                    />
                  </View>
                ) : (
                  <View style={[styles.mono, on && styles.monoOn]}>
                    <T style={[styles.monoText, on && { color: Colors.onLime }]}>{r.mono}</T>
                  </View>
                )}
                <View style={{ flex: 1, gap: 2 }}>
                  <T variant="label">{r.name}</T>
                  <T variant="small">{on ? 'Connected' : r.blurb}</T>
                </View>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={on ? `Disconnect ${r.name}` : `Connect ${r.name}`}
                  onPress={() => toggleConnected(r.id)}
                  hitSlop={8}>
                  {on ? (
                    <Pill tone="outline" icon={Check} tall>
                      Connected
                    </Pill>
                  ) : (
                    <Pill tone="neutral" icon={Plus} tall>
                      Connect
                    </Pill>
                  )}
                </Pressable>
              </View>
            );
          })}
        </Card>
        <View style={styles.note}>
          <Lock size={16} strokeWidth={STROKE} color={Colors.inkMuted} style={{ marginTop: 2 }} />
          <T variant="small" style={{ flex: 1 }}>
            PanTree only adds items to your cart. You always check out in the store’s own app.
          </T>
        </View>

        <T variant="section" style={styles.section}>
          Data
        </T>
        <Card>
          <T variant="small">{pantry.length} items in your pantry, stored on this phone.</T>
          <Button icon={Trash2} title="Clear Pantry" kind="secondary" onPress={confirmClear} />
        </Card>

        <T variant="section" style={styles.section}>
          Demo
        </T>
        <Card>
          <T variant="small">Move every date back a week, as if time passed, so the next haul builds itself.</T>
          <Button icon={FastForward} title="Jump Ahead a Week" kind="secondary" onPress={() => timeTravel(7)} />
          <Button icon={RotateCcw} title="Replay Onboarding" kind="ghost" onPress={() => setOnboarded(false)} />
          <Button
            icon={Eraser}
            title={wipeArmed ? 'Tap Again to Wipe Everything' : 'Start Over as New User'}
            kind="ghost"
            danger
            onPress={() => {
              if (!wipeArmed) {
                setWipeArmed(true);
                setTimeout(() => setWipeArmed(false), 4000);
                return;
              }
              setWipeArmed(false);
              resetAll();
            }}
          />
        </Card>
      </ScrollView>
      {goalOpen && <GoalScreen onClose={() => setGoalOpen(false)} />}
      {autoOpen && <AutopilotScreen onClose={() => setAutoOpen(false)} />}
      {listOpen && <ListImport onClose={() => setListOpen(false)} />}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 140, gap: 14 },
  sectionHead: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 8,
  },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: Fonts.regular,
    fontSize: 16,
    color: Colors.ink,
    boxShadow: Shadow,
  },
  prefLabel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  goalRow: { flexDirection: 'row', alignItems: 'center', gap: 12, padding: 16 },
  goalIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  mono: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: Colors.fill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monoOn: { backgroundColor: Colors.lime },
  logoTile: { backgroundColor: Colors.card, borderWidth: 1, borderColor: Colors.border, overflow: 'hidden' },
  logo: { width: 32, height: 32 },
  logoFill: { width: 40, height: 40, borderRadius: 12 },
  monoText: {
    fontFamily: Fonts.extrabold,
    fontSize: 14,
    letterSpacing: 0.4,
    color: Colors.ink,
  },
  note: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  section: { marginTop: 8 },
});
