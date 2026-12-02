import { Alert, ScrollView, StyleSheet, Switch, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import { Droplet, Leaf, Lock, MilkOff, Nut, Trash2, WheatOff } from 'lucide-react-native';

import { Button, Card, Pill, STROKE, T, type IconType } from '@/components/ui';
import { Colors, Fonts, Shadow } from '@/constants/theme';
import { PREFERENCE_OPTIONS, useStore } from '@/lib/store';

const PREF_ICONS: Record<string, IconType> = {
  'Nut allergy': Nut,
  'Gluten-free': WheatOff,
  'Dairy-free': MilkOff,
  Vegetarian: Leaf,
  'Low sodium': Droplet,
};

export default function ProfileScreen() {
  const { preferences, togglePreference, clearPantry, pantry, name, setName } = useStore();

  function confirmClear() {
    Alert.alert('Clear pantry?', 'This removes every item and its purchase history.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: clearPantry },
    ]);
  }

  return (
    <SafeAreaView style={styles.screen} edges={['top']}>
      <ScrollView contentContainerStyle={styles.list}>
        <T variant="title">Account</T>

        <View style={{ gap: 8 }}>
          <T variant="label">Your name</T>
          <TextInput
            value={name ?? ''}
            onChangeText={setName}
            placeholder="So PanTree can greet you"
            placeholderTextColor={Colors.inkMuted}
            autoCapitalize="words"
            autoComplete="given-name"
            returnKeyType="done"
            style={styles.input}
            accessibilityLabel="Your name"
          />
        </View>

        <View style={styles.sectionHead}>
          <T variant="label">Dietary preferences</T>
          <Pill>Optional</Pill>
        </View>
        <Card style={{ padding: 0, gap: 0 }}>
          {PREFERENCE_OPTIONS.map((pref, i) => (
            <View key={pref} style={[styles.row, i > 0 && styles.divider]}>
              <View style={styles.prefLabel}>
                {(() => {
                  const Icon = PREF_ICONS[pref];
                  return Icon ? <Icon size={20} strokeWidth={STROKE} color={Colors.ink} /> : null;
                })()}
                <T>{pref}</T>
              </View>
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
          <Lock size={16} strokeWidth={STROKE} color={Colors.inkMuted} style={{ marginTop: 2 }} />
          <T variant="small" style={{ flex: 1 }}>
            Only you see this. PanTree uses it to flag conflicting items before your cart goes out,
            and never guesses health details from your purchases.
          </T>
        </View>

        <T style={styles.section}>Data</T>
        <Card>
          <T variant="small">{pantry.length} items in your pantry, stored on this phone.</T>
          <Button icon={Trash2} title="Clear pantry" kind="secondary" onPress={confirmClear} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: Colors.bg },
  list: { padding: 20, paddingBottom: 140, gap: 14 },
  sectionHead: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  input: {
    backgroundColor: Colors.card,
    borderRadius: 16,
    paddingHorizontal: 16,
    paddingVertical: 14,
    fontFamily: Fonts.regular,
    fontSize: 16,
    color: Colors.ink,
    boxShadow: Shadow,
  },
  prefLabel: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: Colors.border },
  note: { flexDirection: 'row', gap: 8, paddingHorizontal: 4 },
  section: { fontFamily: Fonts.semibold, fontSize: 14, color: Colors.inkMuted, marginTop: 8 },
});
