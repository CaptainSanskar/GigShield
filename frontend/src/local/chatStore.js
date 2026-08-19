import AsyncStorage from '@react-native-async-storage/async-storage';

const CONVERSATIONS_KEY = '@gigapp_conversations';
const ACTIVE_CONVO_KEY = '@gigapp_active_conversation';

function generateId() {
  return `convo_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export async function loadConversations() {
  try {
    const json = await AsyncStorage.getItem(CONVERSATIONS_KEY);
    return json ? JSON.parse(json) : [];
  } catch {
    return [];
  }
}

export async function saveConversations(conversations) {
  try {
    await AsyncStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(conversations));
  } catch (error) {
    // Historically silent; warn so quota problems are diagnosable in dev.
    console.warn('saveConversations failed:', error?.message || error);
  }
}

export async function getActiveConversationId() {
  try {
    return await AsyncStorage.getItem(ACTIVE_CONVO_KEY);
  } catch {
    return null;
  }
}

export async function saveActiveConversationId(id) {
  try {
    if (id) {
      await AsyncStorage.setItem(ACTIVE_CONVO_KEY, id);
    } else {
      await AsyncStorage.removeItem(ACTIVE_CONVO_KEY);
    }
  } catch {
    // silent fail
  }
}

export function createConversation(firstMessage) {
  const title = firstMessage || 'New Chat';
  const now = new Date().toISOString();
  return {
    id: generateId(),
    title: title.length > 50 ? title.substring(0, 50) + '...' : title,
    messages: [],
    createdAt: now,
    updatedAt: now,
  };
}

export async function deleteConversation(id) {
  const conversations = await loadConversations();
  const filtered = conversations.filter(c => c.id !== id);
  // Write directly so a real storage failure surfaces to the caller
  // instead of visually clearing a list that reloads next launch.
  await AsyncStorage.setItem(CONVERSATIONS_KEY, JSON.stringify(filtered));
  return filtered;
}

export function formatConversationTime(isoString) {
  if (!isoString) return '';
  const date = new Date(isoString);
  const now = new Date();
  const diffMs = now - date;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 1) return 'Just now';
  if (diffMins < 60) return `${diffMins}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-IN', { month: 'short', day: 'numeric' });
}
