import AsyncStorage from '@react-native-async-storage/async-storage';

const SESSION_KEY = '@gigapp_doc_rag_session';

// Single active temporary document-RAG session. Uploading a new document
// replaces (and cleans up) the previous one, so storage never accumulates
// stale temporary documents.
export async function getDocSession() {
  try {
    const json = await AsyncStorage.getItem(SESSION_KEY);
    return json ? JSON.parse(json) : null;
  } catch {
    return null;
  }
}

export async function saveDocSession(session) {
  await AsyncStorage.setItem(SESSION_KEY, JSON.stringify(session));
  return session;
}

export async function clearDocSession() {
  await AsyncStorage.removeItem(SESSION_KEY);
}

export async function appendDocChat(sessionId, messages) {
  const session = await getDocSession();
  if (!session || session.id !== sessionId) return null;
  session.chat = [...(session.chat || []), ...messages];
  session.updated_at = new Date().toISOString();
  return saveDocSession(session);
}

export async function createDocSession(meta) {
  const session = {
    id: `docrag_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    chat: [],
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
    ...meta,
  };
  await saveDocSession(session);
  return session;
}
