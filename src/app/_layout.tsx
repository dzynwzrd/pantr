import { Fraunces_600SemiBold, Fraunces_700Bold } from '@expo-google-fonts/fraunces';
import {
  Manrope_400Regular,
  Manrope_500Medium,
  Manrope_600SemiBold,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect, useLayoutEffect, useRef } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import {
  NAV_TABS,
  NavButton,
  NavIndicator,
  ScanFab,
  useFloatingNavStyle,
  useTabIndex,
} from '@/components/floating-nav';
import { AutopilotRunner } from '@/components/autopilot';
import { Onboarding } from '@/components/onboarding';
import { Colors } from '@/constants/theme';
import { StoreProvider, useStore } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Fraunces_600SemiBold,
    Fraunces_700Bold,
    Manrope_400Regular,
    Manrope_500Medium,
    Manrope_600SemiBold,
    Manrope_700Bold,
    Manrope_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <AppTabs />
      </StoreProvider>
    </GestureHandlerRootView>
  );
}

/** Custom tabs: screens fill the page, a floating icon bar and scan button sit on top. */
function AppTabs() {
  const navStyle = useFloatingNavStyle();
  // While a receipt is being read or sorted, the nav steps aside so it can't cover the sort actions.
  const { scanBusy, ready, onboarded } = useStore();
  return (
    <Tabs style={{ flex: 1, backgroundColor: Colors.bg }}>
      <TabScreens />
      <TabList style={[navStyle, scanBusy && { display: 'none' }]}>
        <NavIndicator />
        {NAV_TABS.map((t) => (
          <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
            <NavButton icon={t.icon} label={t.label} />
          </TabTrigger>
        ))}
      </TabList>
      <ScanFab />
      {/* First run: drawn over everything until it's done or skipped. */}
      <AutopilotRunner />
      {ready && !onboarded && <Onboarding />}
    </Tabs>
  );
}

/**
 * The active screen eases in from the side you're heading toward: a short
 * drift and fade, so switching tabs feels like moving, not cutting.
 */
function TabScreens() {
  const index = useTabIndex();
  const prev = useRef(index);
  const x = useSharedValue(0);
  const o = useSharedValue(1);
  useLayoutEffect(() => {
    if (prev.current === index) return;
    const dir = index > prev.current ? 1 : -1;
    prev.current = index;
    const ease = { duration: 300, easing: Easing.out(Easing.cubic) };
    x.set(dir * 24);
    o.set(0.2);
    x.set(withTiming(0, ease));
    o.set(withTiming(1, ease));
  }, [index, x, o]);
  const style = useAnimatedStyle(() => ({
    opacity: o.get(),
    transform: [{ translateX: x.get() }],
  }));
  return (
    <Animated.View style={[{ flex: 1, minHeight: 0 }, style]}>
      {/* minHeight: 0 keeps each screen at screen height so its ScrollView can scroll. */}
      <TabSlot style={{ flex: 1, minHeight: 0 }} />
    </Animated.View>
  );
}
