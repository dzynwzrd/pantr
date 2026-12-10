import { useEffect, useState } from 'react';
import { Image, Linking, Pressable, ScrollView, Share, StyleSheet, View } from 'react-native';
import Animated, { FadeInDown, FadeOutDown } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { SwipeRow } from '@/components/swipe-row';
import { ExternalLink, Link2, Plus, Send, Share as ShareIcon, SkipForward, Store, TriangleAlert, Trash2, Undo2 } from 'lucide-react-native';

import { CATEGORY_ICONS } from '@/components/category-icons';

import { CategoryPicker } from '@/components/category-picker';
import { SentSheet, type SentInfo } from '@/components/sent-sheet';
import { StoreLogo } from '@/components/store-logo';
import { Button, Card, Pill, Segmented, T } from '@/components/ui';
import { Caps, Colors, Fonts } from '@/constants/theme';
import { intervalLabel, predict, RESTOCK_WINDOW_DAYS, runOutLabel } from '@/lib/predict';
import { LOGO_IS_WORDMARK, RETAILER_LOGOS } from '@/lib/retailer-logos';
import { retailerFor } from '@/lib/retailers';
import { activeConflicts, useStore } from '@/lib/store';
import { CATEGORY_LABEL, type Category, type PantryItem } from '@/lib/types';

type Mode = 'store' | 'digital';
type Toast = { text: string; undo?: () => void };
type Entry = { item: PantryItem; p: ReturnType<typeof predict> };

const ANY_STORE = 'Any store';
const CATEGORY_ORDER = Object.keys(CATEGORY_LABEL) as Category[];

/** Group by the store each item was last bought at, biggest group first. */
function byStore(entries: Entry[]) {
  const groups = new Map<string, Entry[]>();
  for (const e of entries) {
    const key = e.item.store?.trim() || ANY_STORE;
    groups.set(key, [...(groups.get(key) ?? []), e]);
  }
  return [...groups.entries()].sort(([a, x], [b, y]) =>
    a === ANY_STORE ? 1 : b === ANY_STORE ? -1 : y.length - x.length,
  );
}

export default function CartScreen() {
  const {
    pantry,
    preferences,
    setCategory,
    removeItem,
    setHaul,
    connected,
    toggleConnected,
    sentHaul,
    sendHaul,
    unsend,
    setScanBusy,
  } = useStore();
  const [sent, setSent] = useState<SentInfo | null>(null);
  // The floating nav steps aside while the sent sheet is up.
  useEffect(() => {
    if (sent) {
      setScanBusy(true);
      return () => setScanBusy(false);
    }
  }, [sent, setScanBusy]);
  const [mode, setMode] = useState<Mode>('digital');
  const [checked, setChecked] = useState<string[]>([]);
  const [open, setOpen] = useState<string | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4000);
    return () => clearTimeout(t);
  }, [toast]);

  const withPrediction = pantry.map((item) => ({ item, p: predict(item) })).sort((a, b) => a.p.daysLeft - b.p.daysLeft);
  const isDue = (daysLeft: number) => daysLeft <= RESTOCK_WINDOW_DAYS;
  // Sent items wait for checkout in their own section, out of the haul and out of Later.
  const sentIds = new Set(sentHaul?.ids ?? []);
  const sentRows = withPrediction.filter(({ item }) => sentIds.has(item.id));
  const open$ = withPrediction.filter(({ item }) => !sentIds.has(item.id));
  const staged = open$.filter(({ item, p }) => item.haul === 'added' || (item.haul !== 'skipped' && isDue(p.daysLeft)));
  const later = open$.filter((x) => !staged.includes(x));

  function skip(item: PantryItem) {
    const prev = item.haul;
    setOpen(null); // the card moves to Later, so close it
    setHaul(item.id, 'skipped');
    setToast({
      text: `Skipped ${item.name} this haul`,
      undo: () => setHaul(item.id, prev),
    });
  }

  function add(item: PantryItem) {
    const prev = item.haul;
    setOpen(null);
    setHaul(item.id, 'added');
    setToast({
      text: `Added ${item.name} to this haul`,
      undo: () => setHaul(item.id, prev),
    });
  }

  /** Mocked: a real build calls Instacart's shopping-list API or Kroger's Cart API here. */
  function sendToStore(store: string, rows: Entry[]) {
    const r = retailerFor(store);
    if (!connected.includes(r.id)) {
      toggleConnected(r.id);
      setToast({
        text: `${r.name} connected`,
        undo: () => toggleConnected(r.id),
      });
      return;
    }
    // Mocked price check: last known prices, 10% saving estimate (same as Home).
    const total = Math.round(rows.reduce((t, { item }) => t + (item.price ?? 3.5), 0) * 100) / 100;
    const savings = Math.round(total * 0.1 * 100) / 100;
    setOpen(null);
    sendHaul({ at: new Date().toISOString(), retailer: r.id, ids: rows.map(({ item }) => item.id), total, savings });
    setSent({ retailer: r, names: rows.map(({ item }) => item.name), total, savings });
  }

  async function exportCart() {
    const sections = byStore(staged).map(
      ([store, rows]) => `${store}\n${rows.map(({ item }) => `• ${item.name} (${item.quantity})`).join('\n')}`,
    );
    await Share.share({
      title: 'PanTree restock cart',
      message: `PanTree restock cart\n\n${sections.join('\n\n')}`,
    });
  }

  const toggleCheck = (id: string) => setChecked((c) => (c.includes(id) ? c.filter((x) => x !== id) : [...c, id]));

  function Row({
    item,
    p,
    inHaul,
    peekKey,
  }: {
    item: PantryItem;
    p: ReturnType<typeof predict>;
    inHaul: boolean;
    peekKey?: string;
  }) {
    const done = mode === 'store' && checked.includes(item.id);
    const conflicts = activeConflicts(item.conflicts, preferences);
    const expanded = open === item.id;
    // Dim the others only while the open card is actually on screen.
    const anyOpen = !!open && pantry.some((p) => p.id === open);
    const status =
      item.haul === 'skipped'
        ? 'Skipped this haul'
        : item.haul === 'added' && !isDue(p.daysLeft)
          ? 'Added early'
          : null;

    return (
      <SwipeRow
        rounded
        raised={expanded}
        dimmed={anyOpen && !expanded}
        peek={peekKey}
        peekDelay={peekKey === 'cart-add' ? 2600 : 700}
        left={
          inHaul
            ? {
                label: 'Skip',
                icon: SkipForward,
                color: Colors.primary,
                ink: Colors.onPrimary,
                onAction: () => skip(item),
              }
            : undefined
        }
        right={
          inHaul
            ? undefined
            : {
                label: item.haul === 'skipped' ? 'Add back' : 'Add',
                icon: Plus,
                color: Colors.lime,
                ink: Colors.onLime,
                onAction: () => add(item),
              }
        }>
        <Pressable
          onPress={() => (mode === 'store' && inHaul ? toggleCheck(item.id) : setOpen(expanded ? null : item.id))}
          onLongPress={() => setOpen(expanded ? null : item.id)}
          style={styles.row}>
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
            {status && <Pill tone={item.haul === 'added' ? 'success' : 'neutral'}>{status}</Pill>}
            {conflicts.length > 0 && (
              <Pill tone="danger" icon={TriangleAlert}>
                Conflicts: {conflicts.join(', ')}
              </Pill>
            )}
            {expanded && (
              <View style={{ gap: 8, marginTop: 6 }}>
                {inHaul ? (
                  <Button icon={SkipForward} title="Skip This Haul" kind="secondary" onPress={() => skip(item)} />
                ) : (
                  <Button icon={Plus} title="Add to This Haul" onPress={() => add(item)} />
                )}
                <T variant="small">Wrong category? Change it and the restock timing follows.</T>
                <CategoryPicker value={item.category} onChange={(c) => setCategory(item.id, c)} />
                <Button
                  icon={Trash2}
                  title="Remove from Pantry"
                  kind="ghost"
                  danger
                  onPress={() => {
                    setOpen(null);
                    removeItem(item.id);
                  }}
                />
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
          dot
        />

        {pantry.length === 0 ? (
          <Card style={{ alignItems: 'center', paddingVertical: 32 }}>
            <T variant="heading">Nothing here yet</T>
            <T variant="small" style={{ textAlign: 'center' }}>
              Scan a receipt and I’ll line up what you’ll run out of next.
            </T>
          </Card>
        ) : (
          <>
            <T variant="section" style={styles.section}>
              Next haul
            </T>
            {staged.length === 0 ? (
              <View style={styles.row}>
                <T variant="small">You’re stocked for the next {RESTOCK_WINDOW_DAYS} days.</T>
              </View>
            ) : (
              byStore(staged).map(([store, rows], si) => (
                <View key={store} style={styles.stack}>
                  <View style={styles.storeHead}>
                    {(() => {
                      // Show the store's logo when it's a store we send to directly.
                      const r = retailerFor(store);
                      const logo = r.id !== 'instacart' && !LOGO_IS_WORDMARK[r.id] ? RETAILER_LOGOS[r.id] : undefined;
                      return logo ? (
                        <Image source={logo} style={styles.storeLogo} resizeMode="contain" />
                      ) : (
                        <Store size={18} strokeWidth={1.75} color={Colors.ink} />
                      );
                    })()}
                    <T style={styles.storeName}>{store}</T>
                    <T variant="small">
                      {rows.length} {rows.length === 1 ? 'item' : 'items'}
                    </T>
                  </View>
                  {mode === 'store'
                    ? // In the store: one aisle at a time.
                      CATEGORY_ORDER.map((c) => {
                        const inCat = rows.filter(({ item }) => item.category === c);
                        if (inCat.length === 0) return null;
                        const Icon = CATEGORY_ICONS[c];
                        return (
                          <View key={c} style={styles.stack}>
                            <View style={styles.catHead}>
                              <Icon size={14} strokeWidth={1.75} color={Colors.inkMuted} />
                              <T style={styles.catName}>{CATEGORY_LABEL[c]}</T>
                            </View>
                            {inCat.map(({ item, p }) => (
                              <Row
                                key={item.id}
                                item={item}
                                p={p}
                                inHaul
                                peekKey={si === 0 && item.id === rows[0].item.id ? 'cart-skip' : undefined}
                              />
                            ))}
                          </View>
                        );
                      })
                    : rows.map(({ item, p }, i) => (
                        <Row
                          key={item.id}
                          item={item}
                          p={p}
                          inHaul
                          peekKey={si === 0 && i === 0 ? 'cart-skip' : undefined}
                        />
                      ))}
                  {mode === 'digital' &&
                    (() => {
                      const r = retailerFor(store);
                      const on = connected.includes(r.id);
                      return (
                        <View style={styles.sendBox}>
                          <Button
                            icon={on ? Send : Link2}
                            title={on ? r.send : `Connect ${r.name}`}
                            kind={on ? 'primary' : 'secondary'}
                            onPress={() => sendToStore(store, rows)}
                          />
                          {!on && (
                            <T variant="small" style={{ textAlign: 'center' }}>
                              {r.id === 'instacart'
                                ? 'No direct link to this store, so the list goes to Instacart.'
                                : `Connect once and I’ll fill your ${r.name} cart.`}
                            </T>
                          )}
                        </View>
                      );
                    })()}
                </View>
              ))
            )}
            {mode === 'digital' && staged.length > 0 && (
              <Button icon={ShareIcon} title="Share as List" kind="ghost" onPress={exportCart} />
            )}
            {sentRows.length > 0 && (
              <>
                <T variant="section" style={styles.section}>
                  Sent · waiting for checkout
                </T>
                {byStore(sentRows).map(([store, rows]) => {
                  const r = retailerFor(store);
                  return (
                    <Card key={store} style={styles.sentCard}>
                      <View style={styles.sentHead}>
                        <StoreLogo r={r} />
                        <View style={{ flex: 1, gap: 2 }}>
                          <T variant="label">
                            {rows.length} {rows.length === 1 ? 'item' : 'items'} in your{' '}
                            {r.id === 'instacart' ? 'Instacart list' : `${r.name} cart`}
                          </T>
                          <T variant="small" numberOfLines={2}>
                            {rows.map(({ item }) => item.name).join(', ')}
                          </T>
                        </View>
                      </View>
                      <T variant="small">I’ll mark them bought once the order goes through.</T>
                      <View style={styles.sentActions}>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => Linking.openURL(r.cartUrl).catch(() => {})}
                          style={styles.sentBtn}>
                          <ExternalLink size={16} strokeWidth={1.75} color={Colors.ink} />
                          <T style={styles.sentBtnText}>Open {r.name}</T>
                        </Pressable>
                        <Pressable
                          accessibilityRole="button"
                          onPress={() => {
                            const ids = rows.map(({ item }) => item.id);
                            unsend(ids);
                            setToast({ text: `Brought ${ids.length} back to the haul` });
                          }}
                          style={[styles.sentBtn, { backgroundColor: 'transparent' }]}>
                          <Undo2 size={16} strokeWidth={1.75} color={Colors.ink} />
                          <T style={styles.sentBtnText}>Bring Back</T>
                        </Pressable>
                      </View>
                    </Card>
                  );
                })}
              </>
            )}
            {later.length > 0 && (
              <>
                <T variant="section" style={styles.section}>
                  Later
                </T>
                <View style={styles.stack}>
                  {later.map(({ item, p }, i) => (
                    <Row key={item.id} item={item} p={p} inHaul={false} peekKey={i === 0 ? 'cart-add' : undefined} />
                  ))}
                </View>
              </>
            )}
            <T variant="small" style={{ textAlign: 'center' }}>
              Nothing is bought until you check out in the store’s app. Long-press an item for more options.
            </T>
          </>
        )}
      </ScrollView>

      {toast && (
        <Animated.View entering={FadeInDown.duration(200)} exiting={FadeOutDown.duration(200)} style={styles.toast}>
          <T style={styles.toastText} numberOfLines={1}>
            {toast.text}
          </T>
          {toast.undo && (
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                toast.undo?.();
                setToast(null);
              }}
              hitSlop={12}>
              <T style={styles.undo}>Undo</T>
            </Pressable>
          )}
        </Animated.View>
      )}
      <SentSheet sent={sent} onClose={() => setSent(null)} />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 140, gap: 14 },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
  },
  section: { marginTop: 4 },
  stack: { gap: 10 },
  sentCard: { padding: 16, gap: 12 },
  sentHead: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  sentActions: { flexDirection: 'row', gap: 8 },
  sentBtn: {
    height: 36,
    paddingHorizontal: 14,
    borderRadius: 999,
    backgroundColor: Colors.fill,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  sentBtnText: { fontFamily: Fonts.bold, fontSize: 13, color: Colors.ink },
  storeLogo: { width: 22, height: 22, borderRadius: 6 },
  sendBox: { gap: 8, marginTop: 4 },
  storeHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 4,
  },
  storeName: {
    flex: 1,
    fontFamily: Fonts.displaySemi,
    fontSize: 20,
    lineHeight: 26,
    letterSpacing: -0.2,
    color: Colors.ink,
  },
  catHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
    paddingLeft: 2,
  },
  catName: {
    fontFamily: Fonts.bold,
    fontSize: 12,
    lineHeight: 16,
    color: Colors.inkMuted,
    ...Caps,
  },
  row: {
    flexDirection: 'row',
    gap: 12,
    padding: 16,
    backgroundColor: Colors.card,
    borderRadius: 20,
  },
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
  undo: { color: Colors.lime, fontFamily: Fonts.bold },
});
