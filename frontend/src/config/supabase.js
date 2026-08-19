/* eslint-env node */
import { createClient } from '@supabase/supabase-js';

const SUPABASE_URL = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const SUPABASE_ANON_KEY = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

const isNode =
  typeof process !== 'undefined' &&
  process.versions != null &&
  typeof process.versions.node === 'string';

const isWeb =
  typeof window !== 'undefined' &&
  typeof document !== 'undefined';

let supabase;

if (isNode) {
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
} else if (isWeb) {
  // Web: skip AsyncStorage, auth stays in memory
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: true,
    },
  });
} else {
  // React Native (Expo Go / dev client) — load AsyncStorage synchronously
  // via a static require-style import that Metro can resolve at bundle time.
  let storage = undefined;
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    storage = require('@react-native-async-storage/async-storage').default;
  } catch {
    // Not available — auth will be in-memory only.
  }
  supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
      storage,
      autoRefreshToken: true,
      persistSession: true,
      detectSessionInUrl: false,
    },
  });
}

export { supabase };
