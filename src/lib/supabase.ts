import Constants from 'expo-constants';
import { createClient } from '@supabase/supabase-js';

type ExpoExtra = {
  supabaseUrl?: string;
  supabasePublishableKey?: string;
  supabaseSecretKey?: string;
};

const extra = (Constants.expoConfig?.extra ?? {}) as ExpoExtra;

const supabaseUrl = extra.supabaseUrl;
const supabasePublishableKey = extra.supabasePublishableKey;
const supabaseSecretKey = extra.supabaseSecretKey;

if (!supabaseUrl) {
  throw new Error('Missing `expo.extra.supabaseUrl` in app.json');
}

if (!supabasePublishableKey && !supabaseSecretKey) {
  throw new Error(
    'Missing Supabase key: set `expo.extra.supabasePublishableKey` or `expo.extra.supabaseSecretKey` in app.json',
  );
}

// Prefer publishable key when available; fallback to secret key.
const supabaseKey = supabasePublishableKey ?? supabaseSecretKey!;

export const supabase = createClient(supabaseUrl, supabaseKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: false,
  },
});
