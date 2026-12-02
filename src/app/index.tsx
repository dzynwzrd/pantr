import * as ImagePicker from 'expo-image-picker';
import { router } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Image, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { ItemCard, SkeletonCard } from '@/components/item-card';
import { READING_STAGES, ReadingStatus } from '@/components/reading-status';
import { SwipeRow } from '@/components/swipe-row';
import { Button, T } from '@/components/ui';
import { Colors, Fonts, TOP_INSET } from '@/constants/theme';
import { SAMPLE_HISTORY, SAMPLE_RECEIPT } from '@/lib/sample';
import { parseReceipt, prepareImage } from '@/lib/scan';
import { activeConflicts, useStore } from '@/lib/store';
import type { Category, ParsedItem, ParseResult } from '@/lib/types';

type Phase = 'idle' | 'reading' | 'review' | 'error';

/** How fast parsed cards land one after another (staggered loading). */
const REVEAL_MS = 380;
/** How long each status line shows while the AI reads. */
const STAGE_MS = 2200;
/** After this long, reassure the user that a long receipt is still working. */
const SLOW_MS = 14000;

export default function ScanScreen() {
  const { preferences, addReceipt } = useStore();
  const [phase, setPhase] = useState<Phase>('idle');
  const [photo, setPhoto] = useState<string | null>(null);
  const [store, setStore] = useState<string | null>(null);
  const [items, setItems] = useState<ParsedItem[]>([]);
  const [shown, setShown] = useState(0);
  const [error, setError] = useState('');
  const [isSample, setIsSample] = useState(false);
  const [stage, setStage] = useState(0);
  const [slow, setSlow] = useState(false);
  const [removed, setRemoved] = useState<{ item: ParsedItem; index: number } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // While the AI reads, step through the stages; hold on the last one.
  useEffect(() => {
    if (phase !== 'reading') return;
    const step = setInterval(
      () => setStage((s) => Math.min(s + 1, READING_STAGES.length - 1)),
      STAGE_MS
    );
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearInterval(step);
      clearTimeout(slowTimer);
    };
  }, [phase]);

  // Reveal parsed cards one at a time, newest on top of the skeletons.
  useEffect(() => {
    if (phase !== 'review' || shown >= items.length) return;
    timer.current = setInterval(() => setShown((n) => n + 1), REVEAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase, items.length, shown]);

  function showResult(result: ParseResult) {
    setStore(result.store);
    setItems(result.items);
    setShown(0);
    setPhase('review');
  }

  async function pick(source: 'camera' | 'library') {
    const opts: ImagePicker.ImagePickerOptions = { mediaTypes: ['images'], quality: 1 };
    let res: ImagePicker.ImagePickerResult;
    if (source === 'camera') {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError('PanTree needs camera access to scan receipts. You can upload a screenshot instead.');
        setPhase('error');
        return;
      }
      res = await ImagePicker.launchCameraAsync(opts);
    } else {
      res = await ImagePicker.launchImageLibraryAsync(opts);
    }
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;

    setIsSample(false);
    setPhoto(asset.uri);
    setStage(0);
    setSlow(false);
    setPhase('reading');
    try {
      const image = await prepareImage(asset.uri, asset.width);
      const data = await parseReceipt(image, preferences);
      if (!data.items?.length) throw new Error('No items found. Is that a receipt or a cart?');
      showResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong.');
      setPhase('error');
    }
  }

  function trySample() {
    setIsSample(true);
    setPhoto(null);
    setStage(0);
    setSlow(false);
    setPhase('reading');
    setTimeout(() => showResult(SAMPLE_RECEIPT), 7500);
  }

  function setCategory(i: number, category: Category) {
    setItems((list) => list.map((it, j) => (j === i ? { ...it, category } : it)));
  }

  function removeLine(i: number) {
    const item = items[i];
    setItems((list) => list.filter((_, j) => j !== i));
    setShown((n) => n - 1);
    setRemoved({ item, index: i });
  }

  function undoRemove() {
    if (!removed) return;
    setItems((list) => [...list.slice(0, removed.index), removed.item, ...list.slice(removed.index)]);
    setShown((n) => n + 1);
    setRemoved(null);
  }

  function save() {
    addReceipt(items, store, isSample ? SAMPLE_HISTORY : undefined);
    reset();
    router.navigate('/cart');
  }

  function reset() {
    setRemoved(null);
    setPhase('idle');
    setItems([]);
    setShown(0);
    setPhoto(null);
    setError('');
  }

  // ----- Idle: one input, nothing to type -----
  if (phase === 'idle' || phase === 'error') {
    return (
      <SafeAreaView style={styles.screen} edges={['top']}>
        <View style={styles.idle}>
          <View style={styles.header}>
            <T variant="title">PanTree</T>
          </View>
          <View style={styles.center}>
            <View style={styles.ring}>
              <View style={styles.receiptGlyph}>
                <View style={[styles.line, { opacity: 0.4 }]} />
                <View style={[styles.line, { opacity: 0.25 }]} />
                <View style={[styles.line, { opacity: 0.25 }]} />
                <View style={[styles.line, { width: 22, opacity: 0.4 }]} />
              </View>
            </View>
            <T variant="heading" style={{ textAlign: 'center' }}>
              Drop in a receipt
            </T>
            <T variant="small" style={{ textAlign: 'center', maxWidth: 260 }}>
              Photo or screenshot. PanTree reads the rest.
            </T>
            {phase === 'error' && (
              <View style={styles.errorBox}>
                <T style={{ color: Colors.warnInk }}>{error}</T>
              </View>
            )}
          </View>
          <View style={styles.actions}>
            <Button title="Upload Receipt" onPress={() => pick('library')} />
            <Button title="Take a photo" kind="secondary" onPress={() => pick('camera')} />
            <Button title="Try a sample receipt" kind="ghost" onPress={trySample} />
          </View>
        </View>
      </SafeAreaView>
    );
  }

  // ----- Reading / review: cards land one by one over skeletons -----
  const visible = items.slice(0, shown);
  const done = phase === 'review' && shown >= items.length;
  const total = items.length || 0;
  // While reading, the bar creeps forward with each stage; then it tracks cards landing.
  const progress =
    phase === 'reading'
      ? ((stage + 1) / (READING_STAGES.length + 1)) * 0.6
      : total
        ? shown / total
        : 0;
  const reviewCount = items.filter((i) => i.confidence === 'low').length;
  const skeletons = phase === 'reading' ? 2 : Math.min(2, total - shown);

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={styles.reviewHeader}>
          <View style={{ flex: 1 }}>
            <T variant="title" style={{ fontSize: 28 }}>
              {store ?? 'Your haul'}
            </T>
            <T variant="small">
              {phase === 'reading'
                ? 'Reading your receipt…'
                : done
                  ? `${total} items${reviewCount ? ` · ${reviewCount} to review` : ''}`
                  : 'Extracting items…'}
            </T>
          </View>
          {photo && <Image source={{ uri: photo }} style={styles.thumb} />}
          {phase === 'review' && (
            <T style={styles.count}>
              {shown} / {total}
            </T>
          )}
        </View>
        <View style={styles.track}>
          <View style={[styles.fill, { width: `${Math.max(progress, 0.04) * 100}%` }]} />
        </View>

        {phase === 'reading' && <ReadingStatus stage={stage} slow={slow} />}

        {done && <T variant="small">Misread line? Swipe it left to drop it.</T>}
        {visible.map((it, i) => (
          <SwipeRow
            key={`${it.rawText}-${i}`}
            left={
              done
                ? { label: 'Drop line', color: Colors.ink, onAction: () => removeLine(i) }
                : undefined
            }>
            <ItemCard
              item={it}
              index={0}
              conflicts={activeConflicts(it.conflicts, preferences)}
              onCategory={(c) => setCategory(i, c)}
            />
          </SwipeRow>
        ))}
        {Array.from({ length: skeletons }, (_, i) => (
          <SkeletonCard key={`s${i}`} dim={i > 0} />
        ))}

        {removed && (
          <View style={styles.undoBar}>
            <T style={{ flex: 1, color: Colors.onDark }} numberOfLines={1}>
              Dropped {removed.item.name}
            </T>
            <Pressable accessibilityRole="button" onPress={undoRemove} hitSlop={12}>
              <T style={styles.undo}>Undo</T>
            </Pressable>
          </View>
        )}
        {done && (
          <View style={styles.actions}>
            <T variant="small" style={{ textAlign: 'center' }}>
              Check the tags, then add everything to your pantry.
            </T>
            <Button title={`Add ${total} items to pantry`} onPress={save} />
            <Button title="Discard" kind="ghost" onPress={reset} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  undoBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: Colors.ink,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  undo: { color: '#9FE3BF', fontFamily: Fonts.semibold },
  idle: { flex: 1, padding: 24, paddingTop: 24 + TOP_INSET, paddingBottom: 110, justifyContent: 'space-between' },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  center: { alignItems: 'center', gap: 14 },
  ring: {
    width: 150,
    height: 150,
    borderRadius: 75,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: 'rgba(23,24,27,0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 6,
  },
  receiptGlyph: {
    width: 58,
    height: 78,
    borderWidth: 2,
    borderColor: 'rgba(23,24,27,0.5)',
    borderRadius: 6,
    padding: 12,
    gap: 8,
  },
  line: { height: 3, backgroundColor: Colors.ink },
  actions: { gap: 10 },
  errorBox: {
    backgroundColor: Colors.warnBg,
    borderRadius: 14,
    padding: 12,
    maxWidth: 320,
  },
  list: { padding: 20, paddingTop: 20 + TOP_INSET, paddingBottom: 140, gap: 12 },
  reviewHeader: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  thumb: { width: 44, height: 58, borderRadius: 6, borderWidth: 1, borderColor: Colors.border },
  count: { fontFamily: Fonts.medium, fontSize: 15, color: Colors.inkMuted },
  track: { height: 4, borderRadius: 999, backgroundColor: Colors.fill, overflow: 'hidden' },
  fill: { height: 4, borderRadius: 999, backgroundColor: Colors.ink },
});
