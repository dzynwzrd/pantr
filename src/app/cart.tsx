import { useEffect, useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SwipeRow } from '@/components/swipe-row';
import { Button, Card, Pill, Segmented, T } from '@/components/ui';
import { Colors, Fonts, TOP_INSET } from '@/constants/theme';
import { intervalLabel, predict, RESTOCK_WINDOW_DAYS, runOutLabel } from '@/lib/predict';
import { activeConflicts, useStore } from '@/lib/store';
import { CATEGORY_LABEL, type Category, type PantryItem } from '@/lib/types';

type Mode = 'store' | 'digital';
type Toast = { text: string; undo: () => void };

export default function CartScreen() {
  const { pantry, preferences, setCategory, removeItem, setHaul } = useStore();
  const [mode, setMode] = useState<Mode>('digital');
  const [checked, setChecked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const withPrediction = pantry
    .map((item) => ({ item, p: predict(item) }))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const isDue = (daysLeft: number) => daysLeft <= RESTOCK_WINDOW_DAYS;
  const staged = withPrediction.filter(
    ({ item, p }) => item.haul === 'added' || (item.haul !== 'skipped' && isDue(p.daysLeft))
  );
  const later = withPrediction.filter((x) => !staged.includes(x));

  function skip(item: PantryItem) {
    const prev = item.haul;
    setHaul(item.id, 'skipped');
    setToast({ text: `Skipped ${item.name} this haul`, undo: () => setHaul(item.id, prev) });
  }

  function add(item: PantryItem) {
    const prev = item.haul;
    setHaul(item.id, 'added');
    setToast({ text: `Added ${item.name} to this haul`, undo: () => setHaul(item.id, prev) });
  }

  async function exportCart() {
    const lines = staged.map(({ item }) => `• ${item.name} (${item.quantity})`);
    await Share.share({
      title: 'PanTree restock cart',
      message: `PanTree restock cart\n\n${lines.join('\n')}`,
    });
  }

  const toggleCheck = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  function Row({
    item,
    p,
    inHaul,
    peekRow,
  }: {
    item: PantryItem;
    p: ReturnType<typeof predict>;
    inHaul: boolean;
    peekRow?: boolean;
  }) {
    const done = mode === 'store' && checked.includes(item.id);
    const conflicts = activeConflicts(item.conflicts, preferences);
    const expanded = open === item.id;
    const status =
      item.haul === 'skipped'
        ? 'Skipped this haul'
        : item.haul === 'added' && !isDue(p.daysLeft)
          ? 'Added early'
          : null;

    return (
      <SwipeRow
        peek={peekRow}
        left={inHaul ? { label: 'Skip this haul', color: Colors.ink, onAction: () => skip(item) } : undefined}
        right={
          inHaul
            ? undefined
            : {
                label: item.haul === 'skipped' ? 'Add back' : 'Add to haul',
                color: Colors.accent,
                onAction: () => add(item),
              }
        }>
        <Pressable
          onPress={() => (mode === 'store' && inHaul ? toggleCheck(item.id) : setOpen(expanded ? null : item.id))}
          onLongPress={() => setOpen(expanded ? null : item.id)}
          style={[styles.row, expanded && styles.rowOpen]}>
          {mode === 'store' && inHaul && (
            <View style={[styles.check, done && styles.checkOn]}>{done && <T style={styles.tick}>✓</T>}</View>
          )}
          <View style={{ flex: 1, gap: 4, opacity: done ? 0.45 : 1 }}>
            <View style={styles.rowTop}>
              <T variant="label" style={[{ flex: 1 }, done && { textDecorationLine: 'line-through' }]}>
                {item.name}
              </T>
              <T variant="small">{item.quantity}</T>
            </View>
            <T variant="small">
              {runOutLabel(p)} ·{' '}
              {p.source === 'learned'
                ? `every ${intervalLabel(p.intervalDays)}, learned from ${p.basedOn} buys`
                : 'AI estimate'}
            </T>
            {status && <Pill tone={item.haul === 'added' ? 'accent' : 'fill'}>{status}</Pill>}
            {conflicts.length > 0 && <Pill tone="warn">⚠ Conflicts: {conflicts.join(', ')}</Pill>}
            {expanded && (
              <View style={{ gap: 8, marginTop: 6 }}>
                {inHaul ? (
                  <Button title="Skip this haul" kind="secondary" onPress={() => skip(item)} />
                ) : (
                  <Button title="Add to this haul" onPress={() => add(item)} />
                )}
                <T variant="small">Wrong tag? Fix it and the restock timing follows.</T>
                <Segmented
                  options={(Object.keys(CATEGORY_LABEL) as Category[]).map((value) => ({
                    value,
                    label: CATEGORY_LABEL[value],
                  }))}
                  value={item.category}
                  onChange={(c) => setCategory(item.id, c)}
                  activeColor={Colors.accent}
                />
                <Button title="Remove from pantry" kind="ghost" onPress={() => removeItem(item.id)} />
              </View>
            )}
          </View>
        </Pressable>
      </SwipeRow>
    );
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.header}>
          <T variant="title">Restock cart</T>
          <T variant="small">{staged.length} staged</T>
        </View>
        <Segmented
          options={[
            { value: 'store', label: 'In-store list' },
            { value: 'digital', label: 'Digital cart' },
          ]}
          value={mode}
          onChange={setMode}
        />

        {pantry.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
            <T variant="heading">Nothing here yet</T>
            <T variant="small" style={{ textAlign: 'center' }}>
              Scan a receipt and PanTree stages what you’ll run out of next.
            </T>
          </Card>
        ) : (
          <>
            <View style={styles.sectionHead}>
              <T style={styles.section}>Next haul</T>
              <T variant="small">← swipe to skip</T>
            </View>
            <Card style={styles.listCard}>
              {staged.length === 0 ? (
                <View style={styles.row}>
                  <T variant="small">You’re stocked for the next {RESTOCK_WINDOW_DAYS} days.</T>
                </View>
              ) : (
                staged.map(({ item, p }, i) => (
                  <Row key={item.id} item={item} p={p} inHaul peekRow={i === 0} />
                ))
              )}
            </Card>
            {mode === 'digital' && staged.length > 0 && (
              <Button title="Export Cart" onPress={exportCart} />
            )}
            {later.length > 0 && (
              <>
                <View style={styles.sectionHead}>
                  <T style={styles.section}>Later</T>
                  <T variant="small">swipe to add →</T>
                </View>
                <Card style={styles.listCard}>
                  {later.map(({ item, p }) => (
                    <Row key={item.id} item={item} p={p} inHaul={false} />
                  ))}
                </Card>
              </>
            )}
            <T variant="small" style={{ textAlign: 'center' }}>
              Nothing is bought until you export. Long-press an item for more options.
            </T>
          </>
        )}
      </ScrollView>

      {toast && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(200)} style={styles.toast}>
          <T style={styles.toastText} numberOfLines={1}>
            {toast.text}
          </T>
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              toast.undo();
              setToast(null);
            }}
            hitSlop={12}>
            <T style={styles.undo}>Undo</T>
          </Pressable>
        </Animated.View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingTop: 20 + TOP_INSET, paddingBottom: 140, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline', marginTop: 4 },
  section: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.inkMuted },
  listCard: { padding: 0, gap: 0, overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: Colors.card,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowOpen: { backgroundColor: '#F4F7F5' },
  rowTop: { flexDirection: 'row', justifyContent: 'space-between', gap: 8 },
  check: {
    width: 24,
    height: 24,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  checkOn: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tick: { color: Colors.onDark, fontSize: 14, fontFamily: Fonts.bold },
  toast: {
    position: 'absolute',
    left: 16,
    right: 16,
    bottom: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.ink,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  toastText: { flex: 1, color: Colors.onDark },
  undo: { color: '#9FE3BF', fontFamily: Fonts.semibold },
});
