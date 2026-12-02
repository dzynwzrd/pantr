import {
  Epilogue_400Regular,
  Epilogue_500Medium,
  Epilogue_600SemiBold,
  Epilogue_700Bold,
  Epilogue_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/epilogue';
import { NativeTabs } from 'expo-router/native-tabs';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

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

  if (!loaded && !error) return null;

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <StoreProvider>
        <NativeTabs
          backgroundColor={Colors.surface}
          indicatorColor={Colors.fill}
          labelStyle={{ selected: { color: Colors.ink } }}>
          <NativeTabs.Trigger name="index">
            <NativeTabs.Trigger.Label>Scan</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="doc.text.viewfinder" md="receipt_long" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="cart">
            <NativeTabs.Trigger.Label>Cart</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="cart" md="shopping_cart" />
          </NativeTabs.Trigger>
          <NativeTabs.Trigger name="profile">
            <NativeTabs.Trigger.Label>Profile</NativeTabs.Trigger.Label>
            <NativeTabs.Trigger.Icon sf="person.crop.circle" md="person" />
          </NativeTabs.Trigger>
        </NativeTabs>
      </StoreProvider>
    </GestureHandlerRootView>
  );
}
