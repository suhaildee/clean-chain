/**
 * Supabase client. Only used for group challenges; solo mode never touches it.
 * The URL and publishable key are public by design (Row Level Security protects
 * the data) and come from EXPO_PUBLIC_ env vars, with no secrets in the app.
 */
import { createClient } from '@supabase/supabase-js';
import { AsyncStorage } from 'expo-sqlite/kv-store';
import { AppState } from 'react-native';

import type { Database } from './database.types';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? '';

export const supabaseConfigured = !!url && !!key;

export const supabase = createClient<Database>(url || 'https://placeholder.supabase.co', key || 'placeholder', {
  auth: {
    storage: AsyncStorage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
    flowType: 'pkce',
  },
});

// Refresh the session only while the app is open.
AppState.addEventListener('change', (state) => {
  if (state === 'active') supabase.auth.startAutoRefresh();
  else supabase.auth.stopAutoRefresh();
});
