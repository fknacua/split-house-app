import { useEffect } from 'react';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { View } from 'react-native';
import { BottomSheetModalProvider } from '@gorhom/bottom-sheet';
import { QueryClientProvider } from '@tanstack/react-query';

import {
  AppProvider,
  EnvStrip,
  ServerUnreachableProvider,
  SuccessToastProvider,
  UpdatePrompt,
} from '@/components';
import { useAppFonts, useBootstrap, useNotificationSchedule, useNotificationTaps } from '@/hooks';
import { useAppStateFocus } from '@/lib/focus-manager';
import { showNotificationsInForeground } from '@/lib/notifications';
import { queryClient } from '@/lib/query-client';
import { useSession } from '@/lib/session';
import { ThemePreferenceProvider, useThemePreference } from '@/lib/theme-preference';
import { ReturningView } from '@/screens/returning/returning-view';
import '@/global.css';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

SplashScreen.preventAutoHideAsync();
showNotificationsInForeground();

export default function RootLayout() {
  return (
    <ThemePreferenceProvider>
      <RootShell />
    </ThemePreferenceProvider>
  );
}

/**
 * The session gate: Sign in without a session; with one, Welcome (no tabs) until First run is
 * finished (`setupComplete`, a month is open), then the app. The Household and template editors
 * sit outside both, since Welcome opens them too. Waits for the bootstrap before choosing, on the Returning
 * screen, which also shows `reminders` while a sign-in to a set-up household sets up the reminders.
 */
function SessionStack() {
  const { pending, signedIn } = useSession();
  const bootstrap = useBootstrap({ enabled: signedIn });
  const setupComplete = bootstrap.data?.setupComplete ?? false;
  const settingUpReminders = useNotificationSchedule({
    pending,
    signedIn,
    loaded: bootstrap.data !== undefined,
    setupComplete,
  });
  useNotificationTaps(signedIn && setupComplete && !settingUpReminders);
  if (pending) return null;
  if (signedIn && !bootstrap.data) return <ReturningView state="loading" />;
  if (settingUpReminders) return <ReturningView state="reminders" />;

  // Order matters: the first screen whose guard passes is the one shown.
  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!signedIn}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && setupComplete}>
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="history/[month]" />
        <Stack.Screen name="bill/[month]/index" />
        <Stack.Screen name="charge/[chargeId]" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn && !setupComplete}>
        <Stack.Screen name="welcome" />
        <Stack.Screen name="setup/start-month" />
        <Stack.Screen name="setup/people" />
        <Stack.Screen name="setup/recurring" />
        <Stack.Screen name="setup/messages" />
        <Stack.Screen name="setup/reminders" />
      </Stack.Protected>
      <Stack.Protected guard={signedIn}>
        <Stack.Screen name="bill/[month]/upload" />
        <Stack.Screen name="household/person/[personId]/index" />
        <Stack.Screen name="household/person/[personId]/edit" />
        <Stack.Screen name="household/add-person" />
        <Stack.Screen name="household/landlord-rooms" />
        <Stack.Screen name="household/split" />
        <Stack.Screen name="settings/template/[kind]/index" />
        <Stack.Screen name="settings/template/[kind]/editor" />
        <Stack.Screen name="__gallery" />
      </Stack.Protected>
    </Stack>
  );
}

function RootShell() {
  const { preference, resolved, loaded: themeLoaded } = useThemePreference();
  const { loaded: fontsLoaded } = useAppFonts();
  useAppStateFocus();

  useEffect(() => {
    if (fontsLoaded && themeLoaded) {
      SplashScreen.hideAsync();
    }
  }, [fontsLoaded, themeLoaded]);

  if (!fontsLoaded || !themeLoaded) {
    return null;
  }

  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <AppProvider mode={preference}>
        <StatusBar style={resolved === 'dark' ? 'light' : 'dark'} />
        <QueryClientProvider client={queryClient}>
          <BottomSheetModalProvider>
            <ServerUnreachableProvider>
              <View className="flex-1 bg-background">
                <SuccessToastProvider>
                  <SessionStack />
                </SuccessToastProvider>
              </View>
            </ServerUnreachableProvider>
          </BottomSheetModalProvider>
        </QueryClientProvider>
        <EnvStrip />
        <UpdatePrompt />
      </AppProvider>
    </GestureHandlerRootView>
  );
}
