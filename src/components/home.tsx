import { router } from 'expo-router';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, T } from '@/components/ui';
import { Colors, Fonts, Shadow, TOP_INSET } from '@/constants/theme';
import { predict, RESTOCK_WINDOW_DAYS, runOutLabel } from '@/lib/predict';
import { useStore } from '@/lib/store';
import { CATEGORY_LABEL, type Category } from '@/lib/types';

const DAY = 24 * 60 * 60 * 1000;

function relativeDay(iso: string) {
  const days = Math.floor((Date.now() - new Date(iso).getTime()) / DAY);
  if (days <= 0) return 'today';
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return new Date(iso).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** The home screen: what's going on with your groceries, then the scan buttons. */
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
  const { pantry } = useStore();
  const today = new Date().toLocaleDateString('en-US', {
    weekday: 'long',
    month: 'short',
    day: 'numeric',
  });

  const predicted = pantry
    .map((item) => ({ item, p: predict(item) }))
    .sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const low = predicted.filter(
    ({ item, p }) => item.haul === 'added' || (item.haul !== 'skipped' && p.daysLeft <= RESTOCK_WINDOW_DAYS)
  );
  const soon = predicted.filter(({ item }) => item.haul !== 'skipped').slice(0, 3);

  const counts = (Object.keys(CATEGORY_LABEL) as Category[]).map((c) => ({
    category: c,
    count: pantry.filter((p) => p.category === c).length,
  }));

  // The most recent purchase date, and what was bought that day.
  const lastDate = pantry.flatMap((p) => p.purchases).sort().at(-1);
  const lastDay = lastDate?.slice(0, 10);
  const lastItems = lastDay ? pantry.filter((p) => p.purchases.some((d) => d.slice(0, 10) === lastDay)) : [];
  const lastStore = lastItems.find((p) => p.store)?.store;

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={{ gap: 2 }}>
          <T variant="small">{today}</T>
          <T variant="title">PanTree</T>
        </View>

        {pantry.length === 0 ? (
          <Card style={{ gap: 16, padding: 20 }}>
            <T variant="heading">Your pantry, without the typing</T>
            {[
              ['Snap a receipt', 'A photo of the paper one, or a screenshot of an online cart.'],
              ['Sort the items', 'Swipe right to keep, left to delete.'],
              ['Restock on time', 'PanTree learns how fast you use things and stages your next haul.'],
            ].map(([title, body], i) => (
              <View key={title} style={styles.step}>
                <View style={styles.stepNum}>
                  <T style={styles.stepNumText}>{i + 1}</T>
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
            <Pressable
              accessibilityRole="button"
              onPress={() => router.navigate('/cart')}
              style={({ pressed }) => [styles.status, pressed && { opacity: 0.9 }]}>
              {low.length > 0 ? (
                <>
                  <View style={styles.statusTop}>
                    <T style={styles.bigNum}>{low.length}</T>
                    <T style={styles.statusLabel}>
                      {low.length === 1 ? 'item' : 'items'} running low
                    </T>
                  </View>
                  <View style={styles.chips}>
                    {low.slice(0, 4).map(({ item }) => (
                      <View key={item.id} style={styles.chip}>
                        <T style={styles.chipText}>{item.name}</T>
                      </View>
                    ))}
                    {low.length > 4 && (
                      <View style={styles.chip}>
                        <T style={styles.chipText}>+{low.length - 4} more</T>
                      </View>
                    )}
                  </View>
                </>
              ) : (
                <View style={{ gap: 4 }}>
                  <T style={[styles.statusLabel, { fontFamily: Fonts.bold, fontSize: 22 }]}>
                    You’re stocked
                  </T>
                  <T style={styles.statusSub}>Nothing runs out in the next {RESTOCK_WINDOW_DAYS} days.</T>
                </View>
              )}
              <T style={styles.statusLink}>Open cart →</T>
            </Pressable>

            {soon.length > 0 && (
              <View style={{ gap: 8 }}>
                <T style={styles.section}>Running out soon</T>
                <Card style={{ padding: 0, gap: 0 }}>
                  {soon.map(({ item, p }, i) => (
                    <View key={item.id} style={[styles.soonRow, i > 0 && styles.divider]}>
                      <T variant="label" style={{ flex: 1 }} numberOfLines={1}>
                        {item.name}
                      </T>
                      <T variant="small">{runOutLabel(p)}</T>
                    </View>
                  ))}
                </Card>
              </View>
            )}

            <View style={{ gap: 8 }}>
              <T style={styles.section}>Pantry at a glance</T>
              <View style={styles.tiles}>
                {counts.map(({ category, count }) => (
                  <View key={category} style={styles.tile}>
                    <T style={styles.tileNum}>{count}</T>
                    <T variant="small">{CATEGORY_LABEL[category]}</T>
                  </View>
                ))}
              </View>
            </View>

            {lastDate && (
              <T variant="small">
                Last scan: {lastStore ? `${lastStore}, ` : ''}
                {relativeDay(lastDate)} · {lastItems.length} {lastItems.length === 1 ? 'item' : 'items'}
              </T>
            )}
          </>
        )}

        {!!error && (
          <View style={styles.errorBox}>
            <T style={{ color: Colors.warnInk }}>{error}</T>
          </View>
        )}

        <View style={{ gap: 10, marginTop: 4 }}>
          <Button title="Scan a receipt" onPress={onCamera} />
          <Button title="Upload a screenshot" kind="secondary" onPress={onUpload} />
          <Button title="Try a sample receipt" kind="ghost" onPress={onSample} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingTop: 20 + TOP_INSET, paddingBottom: 140, gap: 18 },
  step: { flexDirection: 'row', gap: 14, alignItems: 'flex-start' },
  stepNum: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: Colors.accentSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepNumText: { fontFamily: Fonts.bold, color: Colors.accent, fontSize: 15 },
  status: {
    backgroundColor: Colors.accent,
    borderRadius: 24,
    padding: 20,
    gap: 14,
    boxShadow: Shadow,
  },
  statusTop: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  bigNum: {
    fontFamily: Fonts.extrabold,
    fontSize: 56,
    lineHeight: 58,
    letterSpacing: -2.5,
    color: Colors.onDark,
    fontVariant: ['tabular-nums'],
  },
  statusLabel: { fontFamily: Fonts.semibold, fontSize: 18, color: Colors.onDark, letterSpacing: -0.4 },
  statusSub: { color: 'rgba(243,242,238,0.8)' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    backgroundColor: 'rgba(243,242,238,0.16)',
    borderRadius: 999,
    paddingHorizontal: 12,
    paddingVertical: 5,
  },
  chipText: { color: Colors.onDark, fontSize: 14 },
  statusLink: { fontFamily: Fonts.semibold, color: Colors.onDark, fontSize: 15 },
  section: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.inkMuted },
  soonRow: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingHorizontal: 16, paddingVertical: 14 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  tiles: { flexDirection: 'row', gap: 10 },
  tile: {
    flex: 1,
    backgroundColor: Colors.card,
    borderRadius: 18,
    padding: 14,
    gap: 2,
    boxShadow: Shadow,
  },
  tileNum: { fontFamily: Fonts.bold, fontSize: 26, letterSpacing: -1, color: Colors.ink, fontVariant: ['tabular-nums'] },
  errorBox: { backgroundColor: Colors.warnBg, borderRadius: 14, padding: 12 },
});
