import { supabase } from '../config/supabase';
import { getCurrentUser } from '../services/auth';

const COLLECTIONS = {
  EVIDENCE: 'evidence_items',
  TIMELINES: 'timelines',
  LETTERS: 'letters',
  USER_CONTACTS: 'user_contacts',
};

async function getUserId() {
  const user = await getCurrentUser();
  return user?.id || null;
}

export async function addItem(collection, item) {
  const userId = await getUserId();
  if (!userId) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from(collection)
    .insert({ ...item, user_id: userId })
    .select()
    .single();

  if (error) throw new Error(error.message || 'Failed to save');
  return data;
}

export async function getItems(collection) {
  const userId = await getUserId();
  if (!userId) return [];

  const { data, error } = await supabase
    .from(collection)
    .select('*')
    .eq('user_id', userId)
    .order('created_at', { ascending: false });

  if (error) {
    if (error.message && (
      error.message.includes('relation') && error.message.includes('does not exist') ||
      error.message.includes('table') && error.message.includes('not found') ||
      error.code === '42P01'
    )) {
      throw new Error('DATABASE_SETUP_REQUIRED');
    }
    throw new Error(error.message || 'Failed to load data');
  }
  return data || [];
}

export async function getItem(collection, id) {
  const userId = await getUserId();
  if (!userId) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from(collection)
    .select('*')
    .eq('id', id)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw new Error(error.message || 'Item not found');
  return data;
}

export async function updateItem(collection, id, updates) {
  const userId = await getUserId();
  if (!userId) throw new Error('Not authenticated');

  const { data, error } = await supabase
    .from(collection)
    .update(updates)
    .eq('id', id)
    .eq('user_id', userId)
    .select()
    .maybeSingle();

  if (error) throw new Error(error.message || 'Failed to update');
  return data;
}

export async function deleteItem(collection, id) {
  const userId = await getUserId();
  if (!userId) throw new Error('Not authenticated');

  const { error } = await supabase
    .from(collection)
    .delete()
    .eq('id', id)
    .eq('user_id', userId);

  if (error) throw new Error(error.message || 'Failed to delete');
  return true;
}

export async function getItemsByFilter(collection, filterFn) {
  const items = await getItems(collection);
  return items.filter(filterFn);
}

// Settings storage functions (renamed to avoid conflict with getItem).
// The app_settings table's primary key is (key, user_id) with RLS on
// auth.uid() = user_id, so every statement must scope by the signed-in user.
async function getSetting(key) {
  const userId = await getUserId();
  if (!userId) return null;

  const { data, error } = await supabase
    .from('app_settings')
    .select('value')
    .eq('key', key)
    .eq('user_id', userId)
    .maybeSingle();

  if (error) throw error;
  return data?.value ?? null;
}

async function setSetting(key, value) {
  const userId = await getUserId();
  if (!userId) return false;

  const { error } = await supabase
    .from('app_settings')
    .upsert(
      { key, user_id: userId, value },
      { onConflict: 'key,user_id' }
    );

  if (error) throw error;
  return true;
}

async function removeSetting(key) {
  const userId = await getUserId();
  if (!userId) return false;

  const { error } = await supabase
    .from('app_settings')
    .delete()
    .eq('key', key)
    .eq('user_id', userId);

  if (error) throw error;
  return true;
}

async function clearAll() {
  const userId = await getUserId();
  if (!userId) return;

  for (const collection of Object.values(COLLECTIONS)) {
    const { error } = await supabase
      .from(collection)
      .delete()
      .eq('user_id', userId);

    if (error) console.warn(`clearAll failed for ${collection}:`, error.message);
  }

  const { error } = await supabase
    .from('app_settings')
    .delete()
    .eq('key', 'app_settings');

  if (error) console.warn('clearAll failed for app_settings:', error.message);
}

export { COLLECTIONS, getSetting, setSetting, removeSetting, clearAll };