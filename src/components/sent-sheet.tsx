import { Check, ExternalLink } from 'lucide-react-native';
import { Linking, Pressable, StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeOut, SlideInDown, SlideOutDown } from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { StoreLogo } from '@/components/store-logo';
import { Button, T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { money } from '@/lib/haul';
import type { Retailer } from '@/lib/retailers';

export type SentInfo = { retailer: Retailer; names: string[]; total: number; savings: number };

/** Slides up after a haul is sent: celebrates it and points to the one thing left, checkout. */
export function SentSheet({ sent, onClose }: { sent: SentInfo | null; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  const r = sent?.retailer;
  const n = sent?.names.length ?? 0;
  const summary = n <= 3 ? sent?.names.join(', ') : `${sent?.names.slice(0, 3).join(', ')} and ${n - 3} more`;
  return (
    // Drawn inside the app (not a Modal) so it stays inside the phone frame on web.
    sent &&
    r && (
      <View style={styles.layer}>
        <Animated.View entering={FadeIn.duration(200)} exiting={FadeOut.duration(150)} style={styles.scrim}>
          <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close" />
        </Animated.View>
        <Animated.View
          entering={SlideInDown.duration(280)}
          exiting={SlideOutDown.duration(200)}
          style={[styles.sheet, { paddingBottom: 28 + insets.bottom }]}
          accessibilityViewIsModal>
          <View style={styles.handle} />
          <View style={styles.tick}>
            <Check size={28} strokeWidth={2.25} color={Colors.onLime} />
          </View>
          <View style={{ gap: 8 }}>
            <T style={styles.title}>
              {n} {n === 1 ? 'item is' : 'items are'} in your{' '}
              {r.id === 'instacart' ? 'Instacart list' : `${r.name} cart`}
            </T>
            <T style={styles.body}>
              Check out in the {r.name} app to get them. We’ll mark them bought once the order goes through.
            </T>
          </View>
          <View style={styles.summary}>
            <StoreLogo r={r} />
            <View style={{ flex: 1, gap: 2 }}>
              <T style={styles.total}>{money(sent.total)}</T>
              <T variant="small" numberOfLines={1}>
                {summary}
              </T>
            </View>
            {sent.savings > 0 && (
              <View style={styles.saved}>
                <T style={styles.savedText}>Saved {money(sent.savings)}</T>
              </View>
            )}
          </View>
          <View style={{ gap: 4 }}>
            <Button
              icon={ExternalLink}
              title={`Open ${r.name}`}
              onPress={() => {
                Linking.openURL(r.cartUrl).catch(() => {});
                onClose();
              }}
            />
            <Button title="Done" kind="ghost" onPress={onClose} />
          </View>
        </Animated.View>
      </View>
    )
  );
}

const styles = StyleSheet.create({
  layer: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, zIndex: 50 },
  scrim: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(13,13,13,0.45)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: Colors.card,
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    paddingHorizontal: 24,
    paddingTop: 12,
    gap: 20,
    maxWidth: 560,
    alignSelf: 'center',
    width: '100%',
  },
  handle: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: 'rgba(13,13,13,0.18)' },
  tick: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: Colors.lime,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: { fontFamily: Fonts.displaySemi, fontSize: 28, lineHeight: 32, letterSpacing: -0.5, color: Colors.ink },
  body: { fontFamily: Fonts.medium, fontSize: 15, lineHeight: 22, color: Colors.inkSoft },
  summary: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 16,
    backgroundColor: Colors.fill,
  },
  total: { fontFamily: Fonts.extrabold, fontSize: 18, lineHeight: 24, color: Colors.ink },
  saved: {
    height: 28,
    paddingHorizontal: 10,
    borderRadius: 999,
    backgroundColor: Colors.successBg,
    justifyContent: 'center',
  },
  savedText: { fontFamily: Fonts.bold, fontSize: 12, color: Colors.successInk },
});
