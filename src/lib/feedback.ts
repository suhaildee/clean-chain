import Constants from 'expo-constants';
import * as Device from 'expo-device';
import { Platform } from 'react-native';

import { supabase, supabaseConfigured } from '@/lib/supabase';
import { getState, updateSettings } from '@/store/store';

export type FeedbackKind = 'bug' | 'idea' | 'other' | 'unhappy';

/** A random id for this install, so reports work without an account. */
function installId(): string {
  const s = getState().settings;
  if (s.installId) return s.installId;
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  updateSettings({ installId: id });
  return id;
}

/** What gets attached to every report automatically (brief, section 5b). */
export function deviceDetails() {
  return {
    appVersion: Constants.expoConfig?.version ?? null,
    platform: Platform.OS,
    osVersion: Device.osVersion ?? String(Platform.Version),
    device: Device.modelName ?? null,
  };
}

export async function sendFeedback(input: {
  kind: FeedbackKind;
  message: string;
  screenshot?: { base64: string; type: 'image/jpeg' | 'image/png' } | null;
}): Promise<void> {
  if (!supabaseConfigured) throw new Error('Feedback isn’t set up in this build.');
  const { data, error } = await supabase.functions.invoke('send-feedback', {
    body: {
      kind: input.kind,
      message: input.message.trim(),
      installId: installId(),
      ...deviceDetails(),
      screenshot: input.screenshot?.base64 ?? null,
      screenshotType: input.screenshot?.type ?? null,
    },
  });
  if (error) {
    const status = (error as { context?: { status?: number } }).context?.status;
    throw new Error(
      status === 429 ? 'You’ve sent a few already. Try again in an hour.' : 'Couldn’t send it. Check your connection and try again.',
    );
  }
  if (!data?.ok) throw new Error('Couldn’t send it. Try again.');
}
