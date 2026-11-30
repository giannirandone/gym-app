import './polyfills';
import { createClient } from '@supabase/supabase-js';
import { Platform } from 'react-native';

// Public by design: access is limited by login and row level security.
export const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || 'https://kbzgvnapifiuzhopttvw.supabase.co';
export const SUPABASE_KEY = process.env.EXPO_PUBLIC_SUPABASE_KEY || 'sb_publishable_HqkLbMIM3nL4zIjFgwYxuA_3QNcw_q3';

const storage = (globalThis as { localStorage?: Storage }).localStorage;

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    storage,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: Platform.OS === 'web',
  },
});

export function kv() {
  return storage ?? null;
}
