import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { supabase } from '../config/supabase';

// ─── Testing mode ───
// Set to true only during development to bypass real OAuth with a mock user.
// Must be false before production.
export const TEST_MODE = false;

export async function signInWithGoogle() {
  const redirectTo =
    Platform.OS === 'web'
      ? window.location.origin
      : Linking.createURL('/');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: {
      redirectTo,
      skipBrowserRedirect: true,
    },
  });
  if (error) return { success: false, error: error.message };
  if (data?.url) {
    if (Platform.OS === 'web') {
      window.location.href = data.url;
    } else {
      await Linking.openURL(data.url);
    }
  }
  return { success: true };
}

export async function ensureProfile(user) {
  if (!user?.id) return;
  try {
    await supabase.from('profiles').upsert(
      {
        id: user.id,
        full_name: user.user_metadata?.full_name || user.user_metadata?.name || null,
        avatar_url: user.user_metadata?.avatar_url || user.user_metadata?.picture || null,
        email: user.email || null,
      },
      { onConflict: 'id' }
    );
  } catch {
    // Non-critical — user can still use the app without a profile row.
  }
}

export async function signOut() {
  const { error } = await supabase.auth.signOut();
  if (error) return { success: false, error: error.message };
  return { success: true };
}

export async function getCurrentUser() {
  const { data: { session } } = await supabase.auth.getSession();
  return session?.user || null;
}

export async function getSession() {
  const { data: { session } } = await supabase.auth.getSession();
  return session;
}

export function onAuthStateChange(callback) {
  return supabase.auth.onAuthStateChange((_event, session) => {
    callback(session?.user || null);
  });
}
