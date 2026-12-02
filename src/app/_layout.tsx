import {
  Epilogue_400Regular,
  Epilogue_500Medium,
  Epilogue_600SemiBold,
  Epilogue_700Bold,
  Epilogue_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/epilogue';
import { TabList, TabSlot, TabTrigger, Tabs } from 'expo-router/ui';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { NAV_TABS, NavButton, ScanFab, useFloatingNavStyle } from '@/components/floating-nav';
import { Colors } from '@/constants/theme';
import { StoreProvider } from '@/lib/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, error] = useFonts({
    Epilogue_400Regular,
    Epilogue_500Medium,
    Epilogue_600SemiBold,
    Epilogue_700Bold,
    Epilogue_800ExtraBold,
  });

  useEffect(() => {
    if (loaded || error) SplashScreen.hideAsync();
  }, [loaded, error]);

  const navStyle = useFloatingNavStyle();

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        {/* Custom tabs: screens fill the page, a floating icon bar and scan button sit on top. */}
        <Tabs style={{ flex: 1, backgroundColor: Colors.bg }}>
          {/* minHeight: 0 keeps each screen at screen height so its ScrollView can scroll. */}
          <TabSlot style={{ flex: 1, minHeight: 0 }} />
          <TabList style={navStyle}>
            {NAV_TABS.map((t) => (
              <TabTrigger key={t.name} name={t.name} href={t.href} asChild>
                <NavButton icon={t.icon} label={t.label} />
              </TabTrigger>
            ))}
          </TabList>
          <ScanFab />
        </Tabs>
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
