import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  getSetting as getCloudSetting,
  setSetting as setCloudSetting,
  removeSetting as removeCloudSetting,
  clearAll,
} from './database';

// AsyncStorage keys owned by the app that "Delete All Data" must wipe too.
const LOCAL_STORAGE_KEYS = [
  '@gigapp_conversations',
  '@gigapp_active_conversation',
  '@gigapp_local_evidence',
  '@gigapp_doc_rag_session',
  '@gigapp_policy_docs',
  '@gigapp_policy_alerts',
];

// Settings are stored locally in AsyncStorage as the source of truth so they
// survive restarts even when Supabase is unreachable. The cloud row is a
// best-effort mirror used to restore settings on a fresh device.
const SETTINGS_KEY = '@gigapp_settings';
const CLOUD_SETTINGS_KEY = 'app_settings';

export const DEFAULT_SETTINGS = {
  theme: 'system',
  notificationsEnabled: true,
  emailNotifications: false,
  autoSaveDrafts: true,
  dataSaverMode: false,
  language: 'en',
  biometricAuth: false,
  compactMode: false,
  reducedMotion: false,
};

async function readLocalSettings() {
  try {
    const raw = await AsyncStorage.getItem(SETTINGS_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function writeLocalSettings(settings) {
  await AsyncStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
}

function syncCloud(settings) {
  // Fire-and-forget mirror; failures are expected while offline/signed out.
  setCloudSetting(CLOUD_SETTINGS_KEY, settings).catch(error => {
    console.warn('settings cloud sync skipped:', error.message);
  });
}

export async function getSettings() {
  let stored = await readLocalSettings();
  if (!stored) {
    // First run on this device — try restoring from the cloud once.
    try {
      stored = await getCloudSetting(CLOUD_SETTINGS_KEY);
    } catch {
      // Cloud unreachable or not signed in — defaults are used below.
    }
  }
  if (!stored) return DEFAULT_SETTINGS;
  return { ...DEFAULT_SETTINGS, ...stored };
}

export async function saveSettings(partialSettings) {
  const current = await getSettings();
  const updated = { ...current, ...partialSettings };
  await writeLocalSettings(updated);
  syncCloud(updated);
  return updated;
}

export async function resetSettings() {
  await writeLocalSettings(DEFAULT_SETTINGS);
  syncCloud(DEFAULT_SETTINGS);
  return DEFAULT_SETTINGS;
}

export async function deleteAllAppData() {
  // Cloud cleanup is best effort: when it is unreachable the device-local
  // data below is still wiped so nothing resurfaces after a restart.
  try {
    await clearAll();
    await removeCloudSetting(CLOUD_SETTINGS_KEY);
  } catch (error) {
    console.warn('deleteAllAppData cloud cleanup skipped:', error.message);
  }
  for (const key of [...LOCAL_STORAGE_KEYS, SETTINGS_KEY]) {
    try {
      await AsyncStorage.removeItem(key);
    } catch (e) {
      console.warn(`deleteAllAppData: failed to clear ${key}:`, e);
    }
  }
  return DEFAULT_SETTINGS;
}
