import AsyncStorage from '@react-native-async-storage/async-storage';

const LOCAL_EVIDENCE_KEY = '@gigapp_local_evidence';

// All writes go through one promise queue: concurrent read-modify-write
// cycles (camera finishing while a vault upload saves, a note being edited
// on the detail screen, …) would otherwise silently drop items.
let writeQueue = Promise.resolve();
function enqueueWrite(fn) {
  const run = writeQueue.then(fn, fn);
  // Keep the queue alive even if a write fails.
  writeQueue = run.catch(() => {});
  return run;
}

export async function getLocalEvidence() {
  try {
    const json = await AsyncStorage.getItem(LOCAL_EVIDENCE_KEY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function addLocalEvidence(item) {
  return enqueueWrite(async () => {
    const items = await getLocalEvidence();
    const newItem = {
      id: `local_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
      ...item,
      created_at: new Date().toISOString(),
    };
    items.unshift(newItem);
    await AsyncStorage.setItem(LOCAL_EVIDENCE_KEY, JSON.stringify(items));
    return newItem;
  });
}

export async function deleteLocalEvidence(id) {
  return enqueueWrite(async () => {
    const items = await getLocalEvidence();
    const filtered = items.filter(i => i.id !== id);
    await AsyncStorage.setItem(LOCAL_EVIDENCE_KEY, JSON.stringify(filtered));
    return filtered;
  });
}

export async function updateLocalEvidence(id, patch) {
  return enqueueWrite(async () => {
    const items = await getLocalEvidence();
    const idx = items.findIndex(i => i.id === id);
    if (idx === -1) return null;
    items[idx] = { ...items[idx], ...patch };
    await AsyncStorage.setItem(LOCAL_EVIDENCE_KEY, JSON.stringify(items));
    return items[idx];
  });
}
