import { useState } from 'react';
import { Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Pill, Segmented, T } from '@/components/ui';
import { Colors, Fonts, TOP_INSET } from '@/constants/theme';
import { intervalLabel, predict, RESTOCK_WINDOW_DAYS, runOutLabel } from '@/lib/predict';
import { activeConflicts, useStore } from '@/lib/store';
import { CATEGORY_LABEL, type Category, type PantryItem } from '@/lib/types';

type Mode = 'store' | 'digital';

export default function CartScreen() {
  const { pantry, preferences, setCategory, removeItem } = useStore();
  const [mode, setMode] = useState<Mode>('digital');
  const [checked, setChecked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);

  const withPrediction = pantry
    .map((item) => ({ item, p: predict(item) }))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const staged = withPrediction.filter(({ p }) => p.daysLeft <= RESTOCK_WINDOW_DAYS);
  const later = withPrediction.filter(({ p }) => p.daysLeft > RESTOCK_WINDOW_DAYS);

  async function exportCart() {
    const lines = staged.map(({ item }) => `• ${item.name} (${item.quantity})`);
    await Share.share({
      title: 'PanTree restock cart',
      message: `PanTree restock cart\n\n${lines.join('\n')}`,
    });
  }

  const toggleCheck = (id: string) =>
    setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  function Row({ item, p }: { item: PantryItem; p: ReturnType<typeof predict> }) {
    const done = mode === 'store' && checked.includes(item.id);
    const conflicts = activeConflicts(item.conflicts, preferences);
    const expanded = open === item.id;
    return (
      <Pressable
        onPress={() => (mode === 'store' ? toggleCheck(item.id) : setOpen(expanded ? null : item.id))}
        style={[styles.row, expanded && styles.rowOpen]}>
        {mode === 'store' && (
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
          {conflicts.length > 0 && <Pill tone="warn">⚠ Conflicts: {conflicts.join(', ')}</Pill>}
          {expanded && (
            <View style={{ gap: 8, marginTop: 6 }}>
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
            <T style={styles.section}>Running out soon</T>
            <Card style={{ padding: 0, gap: 0 }}>
              {staged.length === 0 ? (
                <View style={styles.row}>
                  <T variant="small">You’re stocked for the next {RESTOCK_WINDOW_DAYS} days.</T>
                </View>
              ) : (
                staged.map(({ item, p }) => <Row key={item.id} item={item} p={p} />)
              )}
            </Card>
            {mode === 'digital' && staged.length > 0 && (
              <Button title="Export Cart" onPress={exportCart} />
            )}
            {later.length > 0 && (
              <>
                <T style={styles.section}>Later</T>
                <Card style={{ padding: 0, gap: 0 }}>
                  {later.map(({ item, p }) => (
                    <Row key={item.id} item={item} p={p} />
                  ))}
                </Card>
              </>
            )}
            <T variant="small" style={{ textAlign: 'center' }}>
              Nothing is bought until you export. Tap an item to fix its tag.
            </T>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingTop: 20 + TOP_INSET, paddingBottom: 140, gap: 14 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  section: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.inkMuted, marginTop: 4 },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: Colors.border,
  },
  rowOpen: { backgroundColor: Colors.accentSoft },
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
});
