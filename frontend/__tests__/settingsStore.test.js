/**
 * Settings must persist locally even when Supabase is unreachable — the
 * cloud row is only a best-effort mirror.
 */
const storageMap = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  __esModule: true,
  default: {
    getItem: jest.fn(async (k) => (k in storageMap ? storageMap[k] : null)),
    setItem: jest.fn(async (k, v) => { storageMap[k] = v; }),
    removeItem: jest.fn(async (k) => { delete storageMap[k]; }),
  },
}));

// database.js hits Supabase — every call must fail to prove local fallback.
jest.mock('../src/local/database.js', () => ({
  getSetting: jest.fn(async () => { throw new Error('Supabase down'); }),
  setSetting: jest.fn(async () => { throw new Error('Supabase down'); }),
  removeSetting: jest.fn(async () => { throw new Error('Supabase down'); }),
  clearAll: jest.fn(async () => { throw new Error('Supabase down'); }),
  COLLECTIONS: { EVIDENCE: 'evidence_items', TIMELINES: 'timelines', LETTERS: 'letters', USER_CONTACTS: 'user_contacts' },
}));

const AsyncStorage = require('@react-native-async-storage/async-storage').default;
const {
  getSettings,
  saveSettings,
  resetSettings,
  deleteAllAppData,
  DEFAULT_SETTINGS,
} = require('../src/local/settingsStore');

describe('settingsStore with cloud unavailable', () => {
  beforeEach(() => {
    for (const k of Object.keys(storageMap)) delete storageMap[k];
  });

  test('saveSettings persists locally and does not throw', async () => {
    await expect(saveSettings({ theme: 'light' })).resolves.toEqual({
      ...DEFAULT_SETTINGS,
      theme: 'light',
    });
    const stored = JSON.parse(storageMap['@gigapp_settings']);
    expect(stored.theme).toBe('light');
  });

  test('getSettings reads back the locally saved value', async () => {
    await saveSettings({ language: 'hi', compactMode: true });
    const settings = await getSettings();
    expect(settings.language).toBe('hi');
    expect(settings.compactMode).toBe(true);
    // untouched keys keep their defaults
    expect(settings.theme).toBe(DEFAULT_SETTINGS.theme);
  });

  test('getSettings falls back to defaults when nothing is stored', async () => {
    await expect(getSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  test('resetSettings restores defaults locally', async () => {
    await saveSettings({ theme: 'dark', dataSaverMode: true });
    await expect(resetSettings()).resolves.toEqual(DEFAULT_SETTINGS);
    await expect(getSettings()).resolves.toEqual(DEFAULT_SETTINGS);
  });

  test('deleteAllAppData succeeds and wipes local keys even when the cloud fails', async () => {
    await saveSettings({ theme: 'dark' });
    storageMap['@gigapp_conversations'] = '[]';
    storageMap['@gigapp_local_evidence'] = '[]';
    storageMap['@gigapp_doc_rag_session'] = '{}';

    await expect(deleteAllAppData()).resolves.toEqual(DEFAULT_SETTINGS);

    expect(storageMap['@gigapp_settings']).toBeUndefined();
    expect(storageMap['@gigapp_conversations']).toBeUndefined();
    expect(storageMap['@gigapp_local_evidence']).toBeUndefined();
    expect(storageMap['@gigapp_doc_rag_session']).toBeUndefined();
  });
});
