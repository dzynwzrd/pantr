import * as ImagePicker from "expo-image-picker";
import { router, useLocalSearchParams } from "expo-router";
import {
  Check,
  CheckCheck,
  ScanLine,
  ShoppingCart,
  Trash2,
} from "lucide-react-native";
import { useEffect, useRef, useState } from "react";
import { Image, Pressable, ScrollView, StyleSheet, View } from "react-native";
import Animated, { FadeOut, LinearTransition } from "react-native-reanimated";
import { SafeAreaView } from "react-native-safe-area-context";

import { CameraSweep, type Frame } from "@/components/camera-sweep";
import { Home } from "@/components/home";
import { ItemCard, SkeletonCard, isTicket } from "@/components/item-card";
import { ListImport } from "@/components/list-import";
import { READING_STAGES, ReadingStatus } from "@/components/reading-status";
import { SwipeRow } from "@/components/swipe-row";
import { Button, T } from "@/components/ui";
import { Colors, Fonts, Shadow } from "@/constants/theme";
import { SAMPLE_HISTORY, SAMPLE_RECEIPT, sampleSavings } from "@/lib/sample";
import { parseReceipt, prepareImage } from "@/lib/scan";
import { activeConflicts, useStore } from "@/lib/store";
import type { Category, ParsedItem, ParseResult } from "@/lib/types";

type Phase = "idle" | "camera" | "reading" | "review" | "error";
/** A parsed line plus a stable key, so cards keep their identity as others are swiped away. */
type Line = ParsedItem & { key: string };
type LastAction = { kind: "kept" | "deleted"; line: Line; index: number };

let keySeq = 0;

/** How fast parsed cards land one after another (staggered loading). */
const REVEAL_MS = 380;
/** How long each status line shows while the AI reads. */
const STAGE_MS = 2200;
/** After this long, reassure the user that a long receipt is still working. */
const SLOW_MS = 14000;

export default function ScanScreen() {
  const { preferences, addReceipt, setScanBusy, seedSavings } = useStore();
  // The floating scan button navigates here with ?action=camera|upload|sample.
  // The param is cleared once handled, so picking the same action again still fires.
  const { action } = useLocalSearchParams<{ action?: string }>();
  const [listOpen, setListOpen] = useState(false);
  // The floating nav steps aside while the list screen is up.
  useEffect(() => {
    if (listOpen) {
      setScanBusy(true);
      return () => setScanBusy(false);
    }
  }, [listOpen, setScanBusy]);
  const [phase, setPhase] = useState<Phase>("idle");
  const [photo, setPhoto] = useState<string | null>(null);
  const [store, setStore] = useState<string | null>(null);
  const [items, setItems] = useState<Line[]>([]);
  const [shown, setShown] = useState(0);
  const [error, setError] = useState("");
  const [isSample, setIsSample] = useState(false);
  const [stage, setStage] = useState(0);
  const [slow, setSlow] = useState(false);
  const [last, setLast] = useState<LastAction | null>(null);
  const [kept, setKept] = useState(0);
  const [deleted, setDeleted] = useState(0);
  // After a scan, only items worth a look are shown; the rest fold into one line.
  const [showAll, setShowAll] = useState(false);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  // While the AI reads, step through the stages; hold on the last one.
  useEffect(() => {
    if (phase !== "reading") return;
    const step = setInterval(
      () => setStage((s) => Math.min(s + 1, READING_STAGES.length - 1)),
      STAGE_MS,
    );
    const slowTimer = setTimeout(() => setSlow(true), SLOW_MS);
    return () => {
      clearInterval(step);
      clearTimeout(slowTimer);
    };
  }, [phase]);

  // Reveal parsed cards one at a time, newest on top of the skeletons.
  useEffect(() => {
    if (phase !== "review" || shown >= items.length) return;
    timer.current = setInterval(() => setShown((n) => n + 1), REVEAL_MS);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [phase, items.length, shown]);

  useEffect(() => {
    if (!action) return;
    const run = setTimeout(() => {
      if (action === "camera") openCamera();
      else if (action === "upload") pick("library");
      else if (action === "sample") trySample();
      else if (action === "list") setListOpen(true);
      router.setParams({ action: undefined });
    }, 0);
    return () => clearTimeout(run);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [action]);

  function showResult(result: ParseResult) {
    setStore(result.store);
    setItems(result.items.map((it) => ({ ...it, key: `l${keySeq++}` })));
    setKept(0);
    setDeleted(0);
    setLast(null);
    setShown(0);
    setShowAll(false);
    setPhase("review");
  }

  function openCamera() {
    setError("");
    setScanBusy(true);
    setPhase("camera");
  }

  async function pick(source: "camera" | "library") {
    const opts: ImagePicker.ImagePickerOptions = {
      mediaTypes: ["images"],
      quality: 1,
    };
    let res: ImagePicker.ImagePickerResult;
    if (source === "camera") {
      const perm = await ImagePicker.requestCameraPermissionsAsync();
      if (!perm.granted) {
        setError(
          "PanTree needs camera access to scan receipts. You can upload a screenshot instead.",
        );
        setPhase("error");
        return;
      }
      res = await ImagePicker.launchCameraAsync(opts);
    } else {
      res = await ImagePicker.launchImageLibraryAsync(opts);
    }
    const asset = res.canceled ? null : res.assets[0];
    if (!asset) return;
    await read([{ uri: asset.uri, width: asset.width }]);
  }

  /** Read one photo, or every frame of a sweep, and show what the AI found. */
  async function read(frames: Frame[]) {
    setIsSample(false);
    setScanBusy(true);
    setPhoto(frames[0].uri);
    setStage(0);
    setSlow(false);
    setPhase("reading");
    try {
      const images = await Promise.all(
        frames.map((f) => prepareImage(f.uri, f.width)),
      );
      const data = await parseReceipt(images, preferences);
      if (!data.items?.length)
        throw new Error("No items found. Is that a receipt or a cart?");
      showResult(data);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
      setPhase("error");
      setScanBusy(false);
    }
  }

  function trySample() {
    setIsSample(true);
    setScanBusy(true);
    setPhoto(null);
    setStage(0);
    setSlow(false);
    setPhase("reading");
    setTimeout(() => showResult(SAMPLE_RECEIPT), 7500);
  }

  function setCategory(key: string, category: Category) {
    setItems((list) =>
      list.map((it) => (it.key === key ? { ...it, category } : it)),
    );
  }

  const history = isSample ? SAMPLE_HISTORY : undefined;

  /** Swipe right: the item goes straight into the pantry and shows up in the Cart tab. */
  function keep(line: Line) {
    const index = items.findIndex((l) => l.key === line.key);
    addReceipt([line], store, history);
    if (isSample) seedSavings(sampleSavings());
    setItems((list) => list.filter((l) => l.key !== line.key));
    setShown((n) => n - 1);
    setKept((n) => n + 1);
    setLast({ kind: "kept", line, index });
  }

  /** Swipe left: the line is thrown away (misread, or not worth tracking). */
  function remove(line: Line) {
    const index = items.findIndex((l) => l.key === line.key);
    setItems((list) => list.filter((l) => l.key !== line.key));
    setShown((n) => n - 1);
    setDeleted((n) => n + 1);
    setLast({ kind: "deleted", line, index });
  }

  function undoDelete() {
    if (!last || last.kind !== "deleted") return;
    const { line, index } = last;
    setItems((list) => [...list.slice(0, index), line, ...list.slice(index)]);
    setShown((n) => n + 1);
    setDeleted((n) => n - 1);
    setLast(null);
  }

  function keepAll() {
    setConfirmDiscard(false);
    addReceipt(items, store, history);
    if (isSample) seedSavings(sampleSavings());
    setKept((n) => n + items.length);
    setItems([]);
    setShown(0);
    setLast(null);
  }

  function deleteAll() {
    setConfirmDiscard(false);
    setDeleted((n) => n + items.length);
    setItems([]);
    setShown(0);
    setLast(null);
  }

  function reset() {
    setConfirmDiscard(false);
    setScanBusy(false);
    setLast(null);
    setPhase("idle");
    setItems([]);
    setShown(0);
    setPhoto(null);
    setError("");
  }

  // ----- Camera: tap for a short receipt, hold and sweep for a long one -----
  if (phase === "camera") {
    return (
      <CameraSweep
        onFrames={read}
        onSample={trySample}
        onUpload={() => pick("library")}
        onClose={reset}
      />
    );
  }

  // ----- Home: pantry status, then the scan buttons -----
  if (phase === "idle" || phase === "error") {
    return (
      <View style={{ flex: 1 }}>
        <Home
          error={phase === "error" ? error : undefined}
          onUpload={() => pick("library")}
          onCamera={openCamera}
          onSample={trySample}
        />
        {listOpen && <ListImport onClose={() => setListOpen(false)} />}
      </View>
    );
  }

  // ----- Reading / review: cards land one by one over skeletons -----
  const visible = items.slice(0, shown);
  const done = phase === "review" && shown >= items.length;
  const total = items.length + kept + deleted;
  const sorted = done && items.length === 0;
  // While reading, the bar creeps forward with each stage; then it tracks cards landing.
  const progress =
    phase === "reading"
      ? ((stage + 1) / (READING_STAGES.length + 1)) * 0.6
      : total
        ? (shown + kept + deleted) / total
        : 0;
  const flag = (l: Line) =>
    isTicket(l, activeConflicts(l.conflicts, preferences));
  const reviewCount = items.filter(flag).length;
  // Once every card has landed: items worth a look first, the rest folded into one line.
  const fine = done ? visible.filter((l) => !flag(l)) : [];
  const fold = done && !showAll && fine.length > 0;
  const cards = done
    ? [...visible.filter(flag), ...(fold ? [] : fine)]
    : visible;
  const skeletons = phase === "reading" ? 2 : Math.min(2, items.length - shown);

  return (
    <SafeAreaView style={styles.screen} edges={["top"]}>
      <ScrollView contentContainerStyle={styles.list}>
        <View style={{ gap: 12 }}>
          <View style={styles.reviewHeader}>
            <View style={{ flex: 1 }}>
              <T variant="title" style={{ fontSize: 28 }}>
                {store ?? "Your haul"}
              </T>
              <T variant="small">
                {phase === "reading"
                  ? "Reading your receipt…"
                  : sorted
                    ? "All sorted"
                    : done
                      ? reviewCount
                        ? `Got ${items.length} · ${reviewCount} ${reviewCount === 1 ? "needs" : "need"} a look`
                        : `Got ${items.length} · all look right`
                      : "Extracting items…"}
              </T>
            </View>
            {photo && <Image source={{ uri: photo }} style={styles.thumb} />}
            {phase === "review" && !sorted && (
              <T style={styles.count}>
                {shown + kept + deleted} / {total}
              </T>
            )}
          </View>
          <View style={styles.track}>
            <View
              style={[
                styles.fill,
                { width: `${Math.max(progress, 0.04) * 100}%` },
              ]}
            />
          </View>
        </View>

        {phase === "reading" && <ReadingStatus stage={stage} slow={slow} />}

        {cards.map((line, i) => (
          <Animated.View
            key={line.key}
            layout={LinearTransition.duration(220)}
            exiting={FadeOut.duration(160)}
          >
            <SwipeRow
              rounded
              bare={isTicket(
                line,
                activeConflicts(line.conflicts, preferences),
              )}
              peek={done && i === 0 ? "scan" : undefined}
              peekDelay={500}
              left={
                done
                  ? {
                      label: "Delete",
                      icon: Trash2,
                      color: Colors.danger,
                      onAction: () => remove(line),
                    }
                  : undefined
              }
              right={
                done
                  ? {
                      label: "Keep",
                      icon: Check,
                      color: Colors.lime,
                      ink: Colors.onLime,
                      onAction: () => keep(line),
                    }
                  : undefined
              }
            >
              <ItemCard
                item={line}
                index={0}
                conflicts={activeConflicts(line.conflicts, preferences)}
                onCategory={(c) => setCategory(line.key, c)}
              />
            </SwipeRow>
          </Animated.View>
        ))}
        {fold && (
          <Animated.View
            layout={LinearTransition.duration(220)}
            style={styles.foldCard}
          >
            <View style={{ flex: 1, gap: 4 }}>
              <T style={styles.foldTitle}>
                {reviewCount
                  ? `${fine.length} more look right`
                  : `All ${fine.length} look right`}
              </T>
              <T variant="small" numberOfLines={2}>
                {fine.map((l) => l.name).join(", ")}
              </T>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowAll(true)}
              hitSlop={10}
            >
              <T style={styles.foldLink}>Show</T>
            </Pressable>
          </Animated.View>
        )}
        {Array.from({ length: skeletons }, (_, i) => (
          <SkeletonCard key={`s${i}`} dim={i > 0} />
        ))}

        {last && !sorted && (
          <View style={styles.undoBar}>
            <T style={{ flex: 1, color: Colors.onDark }} numberOfLines={1}>
              {last.kind === "kept"
                ? `Kept ${last.line.name}`
                : `Deleted ${last.line.name}`}
            </T>
            {last.kind === "deleted" ? (
              <Pressable
                accessibilityRole="button"
                onPress={undoDelete}
                hitSlop={12}
              >
                <T style={styles.undo}>Undo</T>
              </Pressable>
            ) : (
              <Pressable
                accessibilityRole="button"
                onPress={() => router.navigate("/cart")}
                hitSlop={12}
              >
                <T style={styles.undo}>See cart</T>
              </Pressable>
            )}
          </View>
        )}

        {done && !sorted && (
          <View style={styles.actions}>
            {!confirmDiscard && (
              <Button
                icon={CheckCheck}
                title={
                  reviewCount && fold
                    ? `Looks Good · Keep All ${items.length}`
                    : `Keep All ${items.length} Remaining`
                }
                onPress={keepAll}
              />
            )}
            {confirmDiscard ? (
              <View style={styles.confirm}>
                <T variant="heading">
                  Discard{" "}
                  {items.length === 1
                    ? "this item"
                    : `all ${items.length} items`}
                  ?
                </T>
                <T variant="small">
                  None of {items.length === 1 ? "it" : "them"} will go in your
                  pantry.
                </T>
                <View style={styles.confirmRow}>
                  <Button
                    title="Cancel"
                    kind="secondary"
                    onPress={() => setConfirmDiscard(false)}
                    style={{ flex: 1 }}
                  />
                  <Button
                    icon={Trash2}
                    title="Discard"
                    danger
                    onPress={deleteAll}
                    style={{ flex: 1 }}
                  />
                </View>
              </View>
            ) : (
              <Button
                icon={Trash2}
                title={
                  kept + deleted > 0 ? "Discard Remaining" : "Discard Scan"
                }
                kind="ghost"
                danger
                onPress={() => setConfirmDiscard(true)}
              />
            )}
          </View>
        )}

        {sorted && (
          <View style={styles.sortedBox}>
            <T variant="heading">
              {kept} kept · {deleted} deleted
            </T>
            <T variant="small" style={{ textAlign: "center" }}>
              {kept > 0
                ? "Kept items are in your pantry. I’ll put them in the Cart as they run low."
                : "Nothing was kept from this receipt."}
            </T>
            {kept > 0 && (
              <Button
                icon={ShoppingCart}
                title="Go to Cart"
                onPress={() => {
                  reset();
                  router.navigate("/cart");
                }}
              />
            )}
            <Button
              icon={ScanLine}
              title="Scan Another Receipt"
              kind={kept > 0 ? "secondary" : "primary"}
              onPress={() => {
                reset();
                openCamera();
              }}
            />
            <Button title="Back to Home" kind="ghost" onPress={reset} />
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  sortedBox: {
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: 20,
    boxShadow: Shadow,
    padding: 24,
  },
  undoBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.ink,
    borderRadius: 14,
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  undo: { color: Colors.lime, fontFamily: Fonts.bold },
  foldCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    backgroundColor: Colors.card,
    borderRadius: 20,
    boxShadow: Shadow,
    padding: 20,
  },
  foldTitle: {
    fontFamily: Fonts.bold,
    fontSize: 18,
    lineHeight: 24,
    color: Colors.ink,
  },
  foldLink: {
    fontFamily: Fonts.bold,
    fontSize: 15,
    color: Colors.ink,
    textDecorationLine: "underline",
  },
  // Clear air between the last card and the buttons.
  actions: { gap: 10 },
  confirm: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    padding: 20,
    gap: 6,
  },
  confirmRow: { flexDirection: "row", gap: 10, marginTop: 14 },
  // 36px between the bar and the first card, and between cards.
  list: { padding: 20, paddingBottom: 140, gap: 36 },
  reviewHeader: { flexDirection: "row", alignItems: "center", gap: 12 },
  thumb: {
    width: 44,
    height: 58,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: Colors.border,
  },
  count: { fontFamily: Fonts.medium, fontSize: 15, color: Colors.inkMuted },
  track: {
    height: 4,
    borderRadius: 999,
    backgroundColor: Colors.fill,
    overflow: "hidden",
  },
  fill: { height: 4, borderRadius: 999, backgroundColor: Colors.ink },
});
