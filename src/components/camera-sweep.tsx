import { CameraView, useCameraPermissions } from 'expo-camera';
import { Image as ImageIcon, X, Zap, ZapOff } from 'lucide-react-native';
import { useEffect, useRef, useState } from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { cancelAnimation, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';
import { SafeAreaView } from 'react-native-safe-area-context';

import { STROKE } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

export type Frame = { uri: string; width?: number };

/** One frame every this many ms while the shutter is held. */
const FRAME_MS = 800;
/** A sweep stops itself after this many frames. */
const MAX_FRAMES = 8;
/** On the web demo there's no camera: a drawn receipt slides by instead. */
const DEMO = Platform.OS === 'web';

/**
 * The receipt camera. Tap the shutter for a short receipt; hold it and slide
 * the phone down a long one (a "sweep"), and frames are taken as you go.
 * Letting go sends them all; the AI joins the overlaps.
 */
export function CameraSweep({
  onFrames,
  onSample,
  onUpload,
  onClose,
}: {
  onFrames: (frames: Frame[]) => void;
  /** Web demo: the sweep reads the sample receipt. */
  onSample: () => void;
  onUpload: () => void;
  onClose: () => void;
}) {
  const [perm, requestPerm] = useCameraPermissions();
  const cam = useRef<CameraView>(null);
  const frames = useRef<Frame[]>([]);
  const busy = useRef(false);
  const loop = useRef<ReturnType<typeof setInterval> | null>(null);
  const [count, setCount] = useState(0);
  const [holding, setHolding] = useState(false);
  const [torch, setTorch] = useState(false);
  const slide = useSharedValue(0);

  useEffect(() => {
    if (!DEMO && perm && !perm.granted && perm.canAskAgain) requestPerm();
  }, [perm, requestPerm]);

  useEffect(
    () => () => {
      if (loop.current) clearInterval(loop.current);
    },
    []
  );

  async function grab() {
    if (busy.current || frames.current.length >= MAX_FRAMES) return;
    busy.current = true;
    try {
      if (DEMO) {
        frames.current.push({ uri: 'demo' });
      } else {
        const pic = await cam.current?.takePictureAsync({ quality: 0.6, shutterSound: false });
        if (pic) frames.current.push({ uri: pic.uri, width: pic.width });
      }
      setCount(frames.current.length);
    } finally {
      busy.current = false;
    }
  }

  function start() {
    frames.current = [];
    setCount(0);
    setHolding(true);
    grab();
    loop.current = setInterval(grab, FRAME_MS);
    if (DEMO) slide.value = withTiming(-420, { duration: FRAME_MS * MAX_FRAMES });
  }

  function finish() {
    if (loop.current) clearInterval(loop.current);
    loop.current = null;
    setHolding(false);
    cancelAnimation(slide);
    // Give a frame that's mid-capture a moment to land.
    setTimeout(() => {
      const taken = frames.current;
      if (!taken.length) return;
      if (DEMO) onSample();
      else onFrames(taken);
    }, busy.current ? 400 : 0);
  }

  const receiptStyle = useAnimatedStyle(() => ({ transform: [{ translateY: slide.value }] }));
  const denied = !DEMO && perm && !perm.granted;
  const hint = holding
    ? count > 1
      ? `Keep sliding down… ${count} frames`
      : 'Keep holding, slide down the receipt'
    : 'Tap for a short receipt. Long one? Hold and slide down it.';

  return (
    <View style={styles.screen}>
      {DEMO ? (
        <View style={styles.demoBg}>
          <Animated.View style={[styles.paper, receiptStyle]}>
            {Array.from({ length: 22 }, (_, i) => (
              <View key={i} style={styles.paperRow}>
                <View style={[styles.ink, { width: 70 + ((i * 37) % 60) }]} />
                <View style={[styles.ink, { width: 30 }]} />
              </View>
            ))}
          </Animated.View>
        </View>
      ) : denied ? (
        <View style={styles.demoBg} />
      ) : (
        <CameraView ref={cam} style={StyleSheet.absoluteFill} facing="back" enableTorch={torch} animateShutter={false} />
      )}

      {/* A dark band so the top controls stay readable over a bright receipt. */}
      <View style={styles.band} pointerEvents="none" />

      {/* Guide: lime corners around where the receipt should sit. */}
      <View style={styles.guide} pointerEvents="none">
        <View style={[styles.corner, styles.tl]} />
        <View style={[styles.corner, styles.tr]} />
        <View style={[styles.corner, styles.bl]} />
        <View style={[styles.corner, styles.br]} />
      </View>

      <SafeAreaView style={styles.overlay} edges={['top', 'bottom']} pointerEvents="box-none">
        <View style={styles.topBar}>
          <Pressable accessibilityRole="button" accessibilityLabel="Close camera" onPress={onClose} style={styles.round}>
            <X size={22} strokeWidth={STROKE} color={Colors.onPrimary} />
          </Pressable>
          <Text style={styles.title}>{holding ? 'SWEEPING' : 'SCAN RECEIPT'}</Text>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={torch ? 'Flash off' : 'Flash on'}
            onPress={() => setTorch((t) => !t)}
            style={styles.round}>
            {torch ? (
              <Zap size={22} strokeWidth={STROKE} color={Colors.lime} />
            ) : (
              <ZapOff size={22} strokeWidth={STROKE} color={Colors.onPrimary} />
            )}
          </Pressable>
        </View>

        <View style={{ flex: 1 }} />

        {denied ? (
          <View style={styles.hintBox}>
            <Text style={styles.hintTitle}>Camera’s off</Text>
            <Text style={styles.hint}>Allow camera access in Settings, or upload a screenshot instead.</Text>
          </View>
        ) : (
          <View style={styles.hintBox}>
            {holding && (
              <View style={styles.dots}>
                {Array.from({ length: MAX_FRAMES }, (_, i) => (
                  <View key={i} style={[styles.dot, i < count && styles.dotOn]} />
                ))}
              </View>
            )}
            <Text style={styles.hint}>{DEMO && !holding ? 'Demo camera: hold the button to sweep the sample receipt.' : hint}</Text>
          </View>
        )}

        <View style={styles.controls}>
          <Pressable accessibilityRole="button" accessibilityLabel="Choose a photo instead" onPress={onUpload} style={styles.side}>
            <ImageIcon size={24} strokeWidth={STROKE} color={Colors.onPrimary} />
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Take photo. Hold to sweep a long receipt"
            disabled={!!denied}
            onPressIn={start}
            onPressOut={finish}
            style={[styles.shutter, holding && styles.shutterHeld]}>
            <View style={[styles.shutterCore, holding && { backgroundColor: Colors.lime }]} />
          </Pressable>
          <View style={[styles.side, { backgroundColor: 'transparent' }]} />
        </View>
      </SafeAreaView>
    </View>
  );
}

const CORNER = 30;
const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: '#000' },
  demoBg: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: '#2A2724', alignItems: 'center', overflow: 'hidden' },
  paper: { marginTop: 150, width: 240, backgroundColor: '#FBFAF6', borderRadius: 3, padding: 20, gap: 12 },
  paperRow: { flexDirection: 'row', justifyContent: 'space-between' },
  ink: { height: 7, borderRadius: 2, backgroundColor: '#CFCFC8' },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 110, backgroundColor: 'rgba(13,13,13,0.6)' },
  guide: { position: 'absolute', left: 44, right: 44, top: 130, bottom: 230 },
  corner: { position: 'absolute', width: CORNER, height: CORNER, borderColor: Colors.lime },
  tl: { left: 0, top: 0, borderLeftWidth: 4, borderTopWidth: 4, borderTopLeftRadius: 12 },
  tr: { right: 0, top: 0, borderRightWidth: 4, borderTopWidth: 4, borderTopRightRadius: 12 },
  bl: { left: 0, bottom: 0, borderLeftWidth: 4, borderBottomWidth: 4, borderBottomLeftRadius: 12 },
  br: { right: 0, bottom: 0, borderRightWidth: 4, borderBottomWidth: 4, borderBottomRightRadius: 12 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, paddingHorizontal: 20 },
  topBar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingTop: 8 },
  round: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(242,242,240,0.16)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.bold, fontSize: 13, letterSpacing: 0.8, color: Colors.onPrimary },
  hintBox: {
    alignSelf: 'center',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(13,13,13,0.72)',
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 12,
    marginBottom: 20,
    maxWidth: 320,
  },
  hintTitle: { fontFamily: Fonts.displaySemi, fontSize: 20, color: Colors.onPrimary },
  hint: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 21, color: Colors.onPrimary, textAlign: 'center' },
  dots: { flexDirection: 'row', gap: 5 },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: 'rgba(242,242,240,0.3)' },
  dotOn: { backgroundColor: Colors.lime },
  controls: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 16 },
  side: {
    width: 52,
    height: 52,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(242,242,240,0.16)',
  },
  shutter: {
    width: 78,
    height: 78,
    borderRadius: 39,
    borderWidth: 4,
    borderColor: Colors.onPrimary,
    padding: 4,
  },
  shutterHeld: { borderColor: Colors.lime, transform: [{ scale: 1.08 }] },
  shutterCore: { flex: 1, borderRadius: 35, backgroundColor: Colors.onPrimary },
});
