import { Image, StyleSheet, View } from 'react-native';

import { T } from '@/components/ui';
import { Colors, Fonts } from '@/constants/theme';
import { LOGO_FILLS_TILE, RETAILER_LOGOS } from '@/lib/retailer-logos';
import type { Retailer } from '@/lib/retailers';

/** A store's logo tile: the official logo on white, or its monogram when there's no file. */
export function StoreLogo({ r, size = 40 }: { r: Retailer; size?: number }) {
  const logo = RETAILER_LOGOS[r.id];
  const radius = Math.round(size * 0.3);
  if (logo && LOGO_FILLS_TILE[r.id]) {
    return (
      <Image
        source={logo}
        style={{ width: size, height: size, borderRadius: radius }}
        accessibilityLabel={`${r.name} logo`}
      />
    );
  }
  return (
    <View style={[styles.tile, { width: size, height: size, borderRadius: radius }]}>
      {logo ? (
        <Image
          source={logo}
          style={{ width: size * 0.8, height: size * 0.8 }}
          resizeMode="contain"
          accessibilityLabel={`${r.name} logo`}
        />
      ) : (
        <T style={styles.mono}>{r.mono}</T>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  tile: { backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  mono: { fontFamily: Fonts.extrabold, fontSize: 14, color: Colors.ink },
});
