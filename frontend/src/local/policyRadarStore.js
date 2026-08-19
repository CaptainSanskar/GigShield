import AsyncStorage from '@react-native-async-storage/async-storage';

// Policy Change Radar — minimal local persistence.
// Two AsyncStorage keys only: @gigapp_policy_docs and @gigapp_policy_alerts.
// No live snapshots, no activity, no auto-check bookkeeping — per spec.

const DOCS_KEY = '@gigapp_policy_docs'; // { [platform]: { [doc_name]: DocVersion[] } }
const ALERTS_KEY = '@gigapp_policy_alerts'; // AlertRecord[]

// One-time migration: wipe the four obsolete keys from the old radar
// if they still exist in the user's storage.
const OBSOLETE_KEYS = [
  '@gigapp_policy_snapshots',
  '@gigapp_policy_live_snapshots',
  '@gigapp_policy_changes',
  '@gigapp_worker_activity',
  '@gigapp_radar_last_check',
];

async function readJson(key, fallback) {
  try {
    const raw = await AsyncStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

async function writeJson(key, value) {
  await AsyncStorage.setItem(key, JSON.stringify(value));
}

// Run once on first import to clean up old keys
let _cleanupDone = false;
async function ensureCleanup() {
  if (_cleanupDone) return;
  _cleanupDone = true;
  for (const key of OBSOLETE_KEYS) {
    try {
      await AsyncStorage.removeItem(key);
    } catch {
      // ignore
    }
  }
}

// ─── Policy Documents ────────────────────────────────────────────────────────

/** Get all stored policy documents (seeded + any future additions). */
export async function getPolicyDocs() {
  await ensureCleanup();
  return readJson(DOCS_KEY, {});
}

/** Seed the store with POLICY_DOCS from policyRadarSeed.js if empty. */
export async function seedDocsIfEmpty(seedDocs) {
  await ensureCleanup();
  const existing = await getPolicyDocs();
  if (Object.keys(existing).length > 0) return existing; // already seeded

  // Transform flat POLICY_DOCS array into nested structure:
  // { platform: { doc_name: [ {id, version, text, created_at}, ... ] } }
  const nested = {};
  for (const doc of seedDocs) {
    if (!nested[doc.platform]) nested[doc.platform] = {};
    if (!nested[doc.platform][doc.doc_name]) nested[doc.platform][doc.doc_name] = [];
    nested[doc.platform][doc.doc_name].push({
      id: doc.id,
      version: doc.version,
      text: doc.text,
      created_at: doc.created_at,
    });
  }
  // Sort each doc's versions by created_at ascending
  for (const platform of Object.values(nested)) {
    for (const docName of Object.keys(platform)) {
      platform[docName].sort((a, b) => new Date(a.created_at) - new Date(b.created_at));
    }
  }
  await writeJson(DOCS_KEY, nested);
  return nested;
}

/** Get the two latest versions (old, new) for a platform+doc_name. */
export async function getLatestTwoVersions(platform, docName) {
  const all = await getPolicyDocs();
  const versions = all[platform]?.[docName];
  if (!versions || versions.length < 2) return null;
  return [versions[0], versions[versions.length - 1]]; // [oldest, newest]
}

// ─── Alert Records ───────────────────────────────────────────────────────────

/** Get all alert records (newest first). */
export async function getAlerts() {
  await ensureCleanup();
  const list = await readJson(ALERTS_KEY, []);
  return Array.isArray(list) ? list : [];
}

/**
 * Add an alert record if not already present (dedupe by pairKey).
 * Returns the updated list.
 */
export async function addAlert(record) {
  await ensureCleanup();
  const list = await getAlerts();

  // Dedupe: don't add if we already have an alert for the same platform+doc_name pair
  if (list.some(a => a.pairKey === record.pairKey)) {
    return list;
  }

  const merged = [record, ...list].slice(0, 50); // cap at 50
  await writeJson(ALERTS_KEY, merged);
  return merged;
}

/** Dismiss (delete) an alert by its id. */
export async function dismissAlert(id) {
  await ensureCleanup();
  const list = await getAlerts();
  const filtered = list.filter(a => a.id !== id);
  await writeJson(ALERTS_KEY, filtered);
  return filtered;
}

/** Clear ALL policy radar data (used by Settings → Delete All Data). */
export async function clearAllPolicyRadarData() {
  await AsyncStorage.removeItem(DOCS_KEY);
  await AsyncStorage.removeItem(ALERTS_KEY);
  // Also clean up obsolete keys in case they reappeared
  for (const key of OBSOLETE_KEYS) {
    try {
      await AsyncStorage.removeItem(key);
    } catch {}
  }
}
