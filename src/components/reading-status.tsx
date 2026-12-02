import { StyleSheet, View } from 'react-native';
import Animated, { FadeIn, FadeInDown } from 'react-native-reanimated';

import { T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';

/** The four stages of the AI loop, from the deck's latency slide. */
export const READING_STAGES = [
  { label: 'Reading items', detail: 'Turning receipt shorthand into names' },
  { label: 'Checking weights', detail: 'Counts, sizes and units' },
  { label: 'Sorting shelf life', detail: 'Perishable, pantry or household' },
  { label: 'Predicting restock', detail: 'How long each item should last' },
] as const;

/**
 * Masks the AI's wait: a checklist that advances through the stages, so the
 * user always sees progress instead of a spinner.
 */
export function ReadingStatus({ stage, slow }: { stage: number; slow: boolean }) {
  return (
    <View style={styles.box} accessibilityLiveRegion="polite">
      {READING_STAGES.map((s, i) => {
        const done = i < stage;
        const current = i === stage;
        return (
          <View key={s.label} style={[styles.row, !done && !current && { opacity: 0.4 }]}>
            <View style={[styles.dot, done && styles.dotDone, current && styles.dotCurrent]}>
              {done && <T style={styles.tick}>✓</T>}
            </View>
            <View style={{ flex: 1 }}>
              <T
                variant="label"
                style={[
                  styles.label,
                  done && { color: Colors.inkMuted, fontFamily: Fonts.regular },
                ]}>
                {s.label}
                {current ? '…' : ''}
              </T>
              {current && (
                <Animated.View key={`d${i}`} entering={FadeInDown.duration(250)}>
                  <T variant="small">{s.detail}</T>
                </Animated.View>
              )}
            </View>
          </View>
        );
      })}
      {slow && (
        <Animated.View entering={FadeIn.duration(300)}>
          <T variant="small" style={styles.slow}>
            Almost there. Long receipts take a little longer.
          </T>
        </Animated.View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    backgroundColor: Colors.card,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    gap: 12,
  },
  row: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  dot: {
    width: 22,
    height: 22,
    borderRadius: 11,
    borderWidth: 1.5,
    borderColor: Colors.borderStrong,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 1,
  },
  dotCurrent: { borderColor: Colors.accent, borderWidth: 6 },
  dotDone: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  tick: { color: Colors.onDark, fontSize: 12, fontFamily: Fonts.bold, lineHeight: 14 },
  label: { fontSize: 16 },
  slow: { color: Colors.warnInk, marginTop: 2 },
});
