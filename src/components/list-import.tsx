import { Check, Plus, TriangleAlert, X } from 'lucide-react-native';
import { useMemo, useState, type ReactNode } from 'react';
import { Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import Animated, { SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, STROKE, T } from '@/components/ui';
import { Caps, Colors, Fonts, Shadow } from '@/constants/theme';
import { haulRows } from '@/lib/haul';
import { parseList, restockDays, SAMPLE_LIST, type ListResult } from '@/lib/list';
import { useStore } from '@/lib/store';
import type { ParsedItem } from '@/lib/types';

type Mode = 'need' | 'bought';

/**
 * "Bring your list": paste a list from Notes, a text, anywhere, and Pantr sorts
 * it into the next haul (or the pantry, if you already bought it). Mount it only
 * while open.
 */
export function ListImport({ onClose }: { onClose: () => void }) {
  const { pantry, preferences, addToHaul, addReceipt } = useStore();
  const insets = useSafeAreaInsets();
  const [text, setText] = useState('');
  const [source, setSource] = useState<'paste' | 'sample'>('paste');
  const [result, setResult] = useState<ListResult | null>(null);
  const [mode, setMode] = useState<Mode>('need');
  const [off, setOff] = useState<Set<string>>(new Set()); // matched/new rows the person unticked
  const [extra, setExtra] = useState<Set<string>>(new Set()); // unsure rows they chose to add
  const [dropped, setDropped] = useState<Set<string>>(new Set()); // unsure rows they skipped

  const onHaul = useMemo(() => new Set(haulRows(pantry).map(({ item }) => item.id)), [pantry]);

  function read(list: string, from: 'paste' | 'sample') {
    setSource(from);
    setText(list);
    setResult(parseList(list, pantry, preferences, onHaul));
  }

  const flip = (set: Set<string>, key: string) => {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    return next;
  };

  if (!result) {
    return (
      <Animated.View entering={SlideInDown.duration(260)} exiting={SlideOutDown.duration(200)} style={styles.layer}>
        <SafeAreaView style={{ flex: 1 }} edges={['top']}>
          <View style={styles.top}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close"
              onPress={onClose}
              hitSlop={8}
              style={styles.icon}>
              <X size={22} strokeWidth={STROKE} color={Colors.ink} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.list} keyboardShouldPersistTaps="handled">
            <View style={{ gap: 8 }}>
              <T style={styles.title}>Bring your list</T>
              <T style={styles.sub}>Paste it from Notes, a text, the back of a napkin. I’ll sort out what’s what.</T>
            </View>
            <TextInput
              value={text}
              onChangeText={setText}
              multiline
              placeholder={'eggs\nthe good bread\nmilk (oat!!)'}
              placeholderTextColor={Colors.inkMuted}
              style={styles.paste}
              textAlignVertical="top"
              accessibilityLabel="Your grocery list"
            />
          </ScrollView>
          <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
            <Button title="Read My List" onPress={() => text.trim() && read(text, 'paste')} disabled={!text.trim()} />
            <Button title="Try a Sample List" kind="ghost" onPress={() => read(SAMPLE_LIST, 'sample')} />
          </View>
        </SafeAreaView>
      </Animated.View>
    );
  }

  const r = result;
  const keepMatched = r.matched.filter((m) => !off.has(m.key));
  const keepFresh = r.fresh.filter((f) => !off.has(f.key));
  const keepUnsure = r.unsure.filter((u) => extra.has(u.key));
  const count = keepMatched.length + keepFresh.length + keepUnsure.length;
  const lines = r.matched.length + r.fresh.length + r.unsure.length + r.already.length + r.skipped.length;

  function confirm() {
    if (mode === 'need') {
      addToHaul(
        [...keepMatched.map((m) => m.item.id), ...keepUnsure.filter((u) => u.itemId).map((u) => u.itemId!)],
        [
          ...keepFresh.map((f) => ({ name: f.name, category: f.category, quantity: f.quantity })),
          ...keepUnsure.filter((u) => !u.itemId).map((u) => ({ name: u.name, category: u.category, quantity: '1' })),
        ],
      );
    } else {
      const bought: ParsedItem[] = [
        ...keepMatched.map((m) => ({ name: m.item.name, category: m.item.category, quantity: m.item.quantity })),
        ...keepFresh.map((f) => ({ name: f.name, category: f.category, quantity: f.quantity })),
        ...keepUnsure.map((u) => ({ name: u.name, category: u.category, quantity: '1' })),
      ].map((i) => ({ ...i, rawText: i.name, restockDays: restockDays(i.category), confidence: 'high' as const }));
      addReceipt(bought, null);
    }
    onClose();
  }

  return (
    <Animated.View entering={SlideInDown.duration(260)} exiting={SlideOutDown.duration(200)} style={styles.layer}>
      <SafeAreaView style={{ flex: 1 }} edges={['top']}>
        <View style={styles.top}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close"
            onPress={onClose}
            hitSlop={8}
            style={styles.icon}>
            <X size={22} strokeWidth={STROKE} color={Colors.ink} />
          </Pressable>
          <T variant="small">
            {source === 'sample' ? 'Sample note' : 'Pasted'} · {lines} {lines === 1 ? 'line' : 'lines'}
          </T>
        </View>
        <ScrollView contentContainerStyle={styles.list}>
          <View style={{ gap: 6 }}>
            <T style={styles.title}>Got your list</T>
            <T style={styles.sub}>I matched what I could to what you usually buy. Untick anything you don’t want.</T>
          </View>

          <View style={styles.seg} accessibilityRole="radiogroup">
            {(
              [
                ['need', 'I need these'],
                ['bought', 'I bought these'],
              ] as const
            ).map(([m, label]) => {
              const on = mode === m;
              return (
                <Pressable
                  key={m}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  onPress={() => setMode(m)}
                  style={[styles.segOpt, on && styles.segOn]}>
                  {on && <View style={styles.segDot} />}
                  <T style={[styles.segText, on && { color: Colors.onLime }]}>{label}</T>
                </Pressable>
              );
            })}
          </View>

          {r.matched.length > 0 && (
            <Section label={`Matched to what you buy · ${r.matched.length}`}>
              {r.matched.map((m, i) => (
                <Row
                  key={m.key}
                  first={i === 0}
                  on={!off.has(m.key)}
                  onPress={() => setOff((s) => flip(s, m.key))}
                  title={m.item.name}
                  sub={`from “${m.line}”`}
                />
              ))}
            </Section>
          )}

          {r.fresh.length > 0 && (
            <Section label={`New to your pantry · ${r.fresh.length}`}>
              {r.fresh.map((f, i) => (
                <Row
                  key={f.key}
                  first={i === 0}
                  on={!off.has(f.key)}
                  onPress={() => setOff((s) => flip(s, f.key))}
                  title={f.name}
                  sub={`from “${f.line}” · I’ll learn how fast you use it`}
                />
              ))}
            </Section>
          )}

          {r.unsure.length > 0 && (
            <View style={{ gap: 10 }}>
              <T variant="section">Needs a look · {r.unsure.length}</T>
              {r.unsure.map((u) => {
                const added = extra.has(u.key);
                const skipped = dropped.has(u.key);
                return (
                  <View key={u.key} style={[styles.unsure, skipped && { opacity: 0.5 }]}>
                    <View style={styles.flag}>
                      <TriangleAlert
                        size={14}
                        strokeWidth={2}
                        color={u.reason === 'conflict' ? Colors.dangerInk : Colors.warnInk}
                      />
                      <T
                        style={[
                          styles.flagText,
                          { color: u.reason === 'conflict' ? Colors.dangerInk : Colors.warnInk },
                        ]}>
                        {u.reason === 'conflict' ? `${u.conflict}: worth a second look` : 'Not sure what this means'}
                      </T>
                    </View>
                    <T variant="label">{u.reason === 'vague' ? `“${u.line}”` : u.name}</T>
                    {added || skipped ? (
                      <T variant="small">{added ? 'Adding it.' : 'Skipped.'}</T>
                    ) : (
                      <View style={{ flexDirection: 'row', gap: 8 }}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setExtra((s) => flip(s, u.key))}
                          style={styles.chip}>
                          <T style={styles.chipText}>{u.reason === 'conflict' ? 'Add Anyway' : 'Add as Is'}</T>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => setDropped((s) => flip(s, u.key))}
                          style={[styles.chip, { backgroundColor: 'transparent' }]}>
                          <T style={styles.chipText}>Skip It</T>
                        </Pressable>
                      </View>
                    )}
                  </View>
                );
              })}
            </View>
          )}

          {(r.already.length > 0 || r.skipped.length > 0) && (
            <View style={{ gap: 6, paddingHorizontal: 4 }}>
              {r.already.length > 0 && (
                <T variant="small">
                  <T variant="small" style={{ fontFamily: Fonts.bold, color: Colors.ink }}>
                    {r.already.join(', ')}
                  </T>{' '}
                  {r.already.length === 1 ? 'is' : 'are'} already on your next haul.
                </T>
              )}
              {r.skipped.length > 0 && (
                <T variant="small">
                  Skipped {r.skipped.length} {r.skipped.length === 1 ? 'line that isn’t' : 'lines that aren’t'}{' '}
                  groceries: {r.skipped.map((l) => `“${l}”`).join(', ')}. Good luck with those.
                </T>
              )}
            </View>
          )}
        </ScrollView>
        <View style={[styles.footer, { paddingBottom: 16 + insets.bottom }]}>
          <Button
            icon={Plus}
            title={
              count === 0 ? 'Nothing to Add' : mode === 'need' ? `Add ${count} to Next Haul` : `Add ${count} to Pantry`
            }
            onPress={confirm}
            disabled={count === 0}
          />
        </View>
      </SafeAreaView>
    </Animated.View>
  );
}

function Section({ label, children }: { label: string; children: ReactNode }) {
  return (
    <View style={{ gap: 10 }}>
      <T variant="section">{label}</T>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

function Row({
  title,
  sub,
  on,
  onPress,
  first,
}: {
  title: string;
  sub: string;
  on: boolean;
  onPress: () => void;
  first: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="checkbox"
      accessibilityState={{ checked: on }}
      onPress={onPress}
      style={[styles.row, !first && styles.divider]}>
      <View style={[styles.check, on && styles.checkOn]}>
        {on && <Check size={14} strokeWidth={2.5} color={Colors.onPrimary} />}
      </View>
      <View style={{ flex: 1, gap: 2 }}>
        <T variant="label" style={!on && { color: Colors.inkMuted, textDecorationLine: 'line-through' }}>
          {title}
        </T>
        <T variant="small">{sub}</T>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 60, backgroundColor: Colors.bg },
  top: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    paddingTop: 8,
  },
  icon: { width: 44, height: 44, marginLeft: -10, alignItems: 'center', justifyContent: 'center' },
  list: { padding: 20, paddingTop: 8, paddingBottom: 32, gap: 22 },
  title: { fontFamily: Fonts.display, fontSize: 34, lineHeight: 38, letterSpacing: -0.7, color: Colors.ink },
  sub: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 22, color: Colors.inkSoft },
  paste: {
    minHeight: 240,
    borderRadius: 20,
    backgroundColor: Colors.card,
    padding: 18,
    fontFamily: Fonts.medium,
    fontSize: 17,
    lineHeight: 26,
    color: Colors.ink,
    boxShadow: Shadow,
  },
  footer: { paddingHorizontal: 20, paddingTop: 12, gap: 4 },
  seg: { flexDirection: 'row', backgroundColor: Colors.fill, borderRadius: 999, padding: 4 },
  segOpt: {
    flex: 1,
    minHeight: 40,
    borderRadius: 999,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  segOn: { backgroundColor: Colors.lime },
  segDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.onLime },
  segText: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.inkMuted, ...Caps },
  card: { backgroundColor: Colors.card, borderRadius: 20, boxShadow: Shadow },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  divider: { borderTopWidth: 1, borderTopColor: Colors.border },
  check: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: 'rgba(13,13,13,0.24)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  checkOn: { backgroundColor: Colors.primary, borderColor: Colors.primary },
  unsure: { backgroundColor: Colors.card, borderRadius: 20, padding: 16, gap: 8, boxShadow: Shadow },
  flag: { flexDirection: 'row', alignItems: 'center', gap: 5 },
  flagText: { fontFamily: Fonts.bold, fontSize: 13 },
  chip: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Colors.fill,
    justifyContent: 'center',
  },
  chipText: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.ink },
});
