import * as Notifications from 'expo-notifications';
import { DarkTheme, DefaultTheme, router, Stack, ThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { useEffect } from 'react';
import { AppState, useColorScheme } from 'react-native';

import { Opening } from '@/components/Opening';
import { followProIcon } from '@/lib/appIcon';
import { deviceTimeZone } from '@/lib/dates';
import { restoreSession, syncGroups, syncHolds, updateProfile } from '@/lib/groups';
import { syncReferrals } from '@/lib/referrals';
import { startPurchases } from '@/lib/purchases';
import { registerForPush } from '@/lib/push';
import { rescheduleReminders } from '@/lib/reminders';
import { followDeviceTimeZone, subscribe } from '@/store/store';

SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const scheme = useColorScheme();
  const base = scheme === 'dark' ? DarkTheme : DefaultTheme;
  const theme = {
    ...base,
    colors: {
      ...base.colors,
      primary: scheme === 'dark' ? '#A3E635' : '#18181B',
      background: scheme === 'dark' ? '#0B1412' : '#FAFAF7',
      card: scheme === 'dark' ? '#13201D' : '#FFFFFF',
    },
  };

  useEffect(() => {
    rescheduleReminders().catch(() => {});
    // Keep reminders, and groups on hold after Pro ends, in step with challenges and settings.
    let t: ReturnType<typeof setTimeout> | undefined;
    const unsub = subscribe(() => {
      clearTimeout(t);
      t = setTimeout(() => {
        rescheduleReminders().catch(() => {});
        syncHolds().catch(() => {});
      }, 500);
    });
    // Accounts and group challenges: restore on launch, refresh when the app comes back.
    restoreSession()
      .then(() => registerForPush())
      .catch(() => {})
      .finally(() => {
        startPurchases();
        syncReferrals().catch(() => {});
      });
    followDeviceTimeZone();
    const stopIcon = followProIcon();
    const sub = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      // Days follow the phone's time zone, on the server too (brief, section 5b).
      if (followDeviceTimeZone()) updateProfile({ timezone: deviceTimeZone() }).catch(() => {});
      rescheduleReminders().catch(() => {});
      syncGroups().catch(() => {});
      syncReferrals().catch(() => {});
    });
    // Tapping a push ("Sara joined your challenge") opens that challenge.
    const tap = Notifications.addNotificationResponseReceivedListener((response) => {
      const url = response.notification.request.content.data?.url;
      if (typeof url === 'string' && url.startsWith('/challenge/')) {
        syncGroups()
          .catch(() => {})
          .finally(() => router.push({ pathname: '/challenge/[id]', params: { id: url.split('/')[2] } }));
      } else if (url === '/paywall?reason=welcome') {
        router.push({ pathname: '/paywall', params: { reason: 'welcome' } });
      } else if (typeof url === 'string' && url.startsWith('/check-back?id=')) {
        router.push({ pathname: '/check-back', params: { id: url.split('=')[1] } });
      }
    });
    return () => {
      unsub();
      clearTimeout(t);
      stopIcon();
      sub.remove();
      tap.remove();
    };
  }, []);

  return (
    <ThemeProvider value={theme}>
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: theme.colors.background } }}>
        <Stack.Screen name="index" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="(tabs)" />
        <Stack.Screen
          name="challenge/[id]"
          options={{ headerShown: true, title: '', headerBackTitle: 'Home', headerShadowVisible: false }}
        />
        <Stack.Screen name="checkin-done" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="milestone" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="slip" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="group-milestone" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="finished" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="keep-going" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="all-good" options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="check-back" options={{ presentation: 'fullScreenModal', animation: 'fade' }} />
        <Stack.Screen name="share" options={{ presentation: 'modal' }} />
        <Stack.Screen name="paywall" options={{ presentation: 'modal' }} />
        <Stack.Screen name="safety" options={{ presentation: 'modal' }} />
        <Stack.Screen name="feedback" options={{ presentation: 'modal' }} />
        <Stack.Screen name="currency" options={{ presentation: 'modal' }} />
        <Stack.Screen name="account" options={{ presentation: 'modal' }} />
        <Stack.Screen name="join/[code]" options={{ presentation: 'modal' }} />
        <Stack.Screen name="join/index" options={{ presentation: 'modal' }} />
      </Stack>
      {/* Takes over from the native splash screen, and hides it once it's drawn. */}
      <Opening />
    </ThemeProvider>
  );
}
