import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Pressable, Text, useColorScheme, View } from 'react-native';

import { appleSignInAvailable, signInWithApple, signInWithGoogle, supabaseConfigured } from '@/lib/groups';
import { registerForPush } from '@/lib/push';
import { radius, useColors } from '@/theme';

import { Muted } from './ui';

/** Sign in with Apple (Apple's own button, required by App Review) and Google. */
export function SignIn({ onSignedIn }: { onSignedIn?: (userId: string) => void }) {
  const c = useColors();
  const dark = useColorScheme() === 'dark';
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    appleSignInAvailable().then(setApple);
  }, []);

  if (!supabaseConfigured) return <Muted>Sign-in isn&apos;t set up in this build.</Muted>;

  const run = async (fn: () => Promise<string | null>) => {
    if (busy) return;
    setBusy(true);
    try {
      const id = await fn();
      if (id) {
        registerForPush().catch(() => {});
        onSignedIn?.(id);
      }
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== 'ERR_REQUEST_CANCELED') Alert.alert('Sign in didn’t work', (e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: 10, opacity: busy ? 0.5 : 1 }} pointerEvents={busy ? 'none' : 'auto'}>
      {apple && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={dark ? AppleAuthentication.AppleAuthenticationButtonStyle.WHITE : AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={radius.button}
          style={{ height: 56 }}
          onPress={() => run(signInWithApple)}
        />
      )}
      <Pressable
        accessibilityRole="button"
        onPress={() => run(signInWithGoogle)}
        style={({ pressed }) => ({
          height: 56,
          borderRadius: radius.button,
          borderWidth: 1.5,
          borderColor: c.borderStrong,
          backgroundColor: pressed ? c.tint : c.card,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'center',
          gap: 10,
        })}>
        <Text style={{ fontSize: 20, fontWeight: '700', color: '#4285F4' }} accessibilityElementsHidden>
          G
        </Text>
        <Text style={{ fontSize: 18, fontWeight: '600', color: c.text }}>Continue with Google</Text>
      </Pressable>
      {busy && <ActivityIndicator color={c.primary} style={{ position: 'absolute', alignSelf: 'center', top: 18 }} />}
    </View>
  );
}
