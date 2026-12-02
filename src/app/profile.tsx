import { Alert, ScrollView, StyleSheet, Switch, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Button, Card, Pill, T } from '@/components/ui';
import { Colors, Fonts, TOP_INSET } from '@/constants/theme';
import { PREFERENCE_OPTIONS, useStore } from '@/lib/store';

export default function ProfileScreen() {
  const { preferences, togglePreference, clearPantry, pantry } = useStore();

  function confirmClear() {
    Alert.alert('Clear pantry?', 'This removes every item and its purchase history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearPantry },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <T variant="title">Profile</T>

        <View style={styles.sectionHead}>
          <T variant="label">Dietary preferences</T>
          <Pill>Optional</Pill>
        </View>
        <Card style={{ padding: 0, gap: 0 }}>
          {PREFERENCE_OPTIONS.map((pref, i) => (
            <View key={pref} style={[styles.row, i > 0 && styles.divider]}>
              <T>{pref}</T>
              <Switch
                value={preferences.includes(pref)}
                onValueChange={() => togglePreference(pref)}
                trackColor={{ true: Colors.accent, false: 'rgba(23,24,27,0.15)' }}
                accessibilityLabel={pref}
              />
            </View>
          ))}
        </Card>
        <View style={styles.note}>
          <T variant="small">
            🔒 Only you see this. PanTree uses it to flag conflicting items before your cart goes out,
            and never guesses health details from your purchases.
          </T>
        </View>

        <T style={styles.section}>Data</T>
        <Card>
          <T variant="small">{pantry.length} items in your pantry, stored on this phone.</T>
          <Button title="Clear pantry" kind="secondary" onPress={confirmClear} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingTop: 20 + TOP_INSET, paddingBottom: 140, gap: 14 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  note: { paddingHorizontal: 4 },
  section: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.inkMuted, marginTop: 8 },
});
