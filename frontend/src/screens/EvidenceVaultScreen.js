import React, { useState, useCallback, useRef } from 'react';
import {
  View, Text, FlatList, StyleSheet, Image, Pressable,
  RefreshControl, ActivityIndicator, useWindowDimensions, Platform, Modal, Animated,
} from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Rect, Circle, Defs, LinearGradient as SvgGrad, Stop, RadialGradient, G, Line } from 'react-native-svg';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../constants/theme';
import { getItems, deleteItem, addItem, COLLECTIONS } from '../local/database';
import { uploadFile, uploadFileBlob } from '../services/storage';
import { getCurrentUser } from '../services/auth';
import { getLocalEvidence, addLocalEvidence, deleteLocalEvidence } from '../local/localStore';
import { useStaggeredEntrance, createStaggeredStyle } from '../utils/animations';
import { makeThumbFromDataUrl } from '../utils/imageResize';
import PressableScale from '../components/ui/PressableScale';
import GradientButton from '../components/ui/GradientButton';
import { showAlert } from '../utils/alert';

const E = {
  bg: '#060606',
  surface: '#141414',
  surface2: '#1a1a1a',
  surfaceWarm: '#171512',
  border: '#262422',
  borderSoft: '#1c1a18',
  accent: '#ff5a1f',
  accent2: '#ff8a4d',
  accentDeep: '#d63e0f',
  accentSoft: 'rgba(255, 90, 31, 0.10)',
  accentRing: 'rgba(255, 106, 44, 0.55)',
  accentGlow: 'rgba(255, 96, 33, 0.5)',
  textPrimary: '#f7f6f4',
  textSecondary: '#9d9a96',
  textTertiary: '#6b6864',
};

const FILTER_ICONS = {
  all: null,
  photo: 'camera-outline',
  video: 'videocam-outline',
  document: 'document-text-outline',
  chat_screenshot: 'chatbubble-outline',
  audio: 'mic-outline',
};

const FILTER_LABELS = {
  all: 'All',
  photo: 'Photos',
  video: 'Videos',
  document: 'Documents',
  chat_screenshot: 'Chat Screenshots',
  audio: 'Audio',
};

const TYPE_ICONS = {
  photo: 'camera-outline',
  video: 'videocam-outline',
  document: 'document-text-outline',
  chat_screenshot: 'chatbubble-outline',
  audio: 'mic-outline',
};

const TYPE_COLORS = {
  photo: COLORS.blue,
  video: COLORS.red,
  document: COLORS.lavender,
  chat_screenshot: COLORS.green,
  audio: COLORS.yellow,
};

const COLS = 3;
const GAP = 8;
const ROW1 = ['all', 'photo', 'video', 'document'];
const ROW2 = ['audio', 'chat_screenshot'];

function pickFileWeb() {
  return new Promise((resolve) => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') { resolve(null); return; }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'image/*,video/*,application/pdf,.doc,.docx,.txt';
    input.onchange = () => { const f = input.files && input.files[0]; resolve(f || null); };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

function evidencePayloadFromFile(file, uploadResult) {
  const mime = file.type || '';
  let type = 'document';
  if (mime.startsWith('image/')) type = 'photo';
  else if (mime.startsWith('video/')) type = 'video';
  else if (mime.startsWith('audio/')) type = 'audio';
  return { type, file_url: uploadResult.url, file_path: uploadResult.path, title: file.name || 'Uploaded document', captured_at: new Date().toISOString(), gps_location: null, note: '', source: 'upload' };
}

function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

async function isDevMode() {
  const user = await getCurrentUser();
  return !user;
}

function VaultIllustration() {
  return (
    <View style={vaultStyles.wrap}>
      <Image
        source={require('../../assets/locak.png')}
        style={vaultStyles.image}
        resizeMode='contain'
      />
    </View>
  );
}

const vaultStyles = StyleSheet.create({
  wrap: { position: 'relative', width: 253, height: 236, alignItems: 'center', justifyContent: 'center', marginBottom: 24 },
  image: { width: 237, height: 218 },
});

function EmptyEvidence() {
  return (
    <View style={emptyStyles.container}>
      <VaultIllustration />
      <Text style={emptyStyles.title}>No evidence yet</Text>
      <Text style={emptyStyles.subtitle}>Capture or upload evidence to get started.</Text>
      <View style={emptyStyles.disclaimer}>
        <Ionicons name="shield-checkmark-outline" size={22} color={E.accent2} style={emptyStyles.shieldIcon} />
        <Text style={emptyStyles.disclaimerText}>This is Legal Advice, check the app's policy page or talk to a lawyer</Text>
      </View>
    </View>
  );
}

const emptyStyles = StyleSheet.create({
  container: { alignItems: 'center', paddingTop: 40, paddingHorizontal: 32 },
  title: { fontSize: 24, fontWeight: '700', color: E.textPrimary, marginBottom: 10, letterSpacing: -0.3 },
  subtitle: { fontSize: 15.5, lineHeight: 24, color: E.textSecondary, textAlign: 'center', marginBottom: 28 },
  disclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: E.surfaceWarm, borderWidth: 1, borderColor: E.border, borderRadius: 22, padding: 18, maxWidth: 330 },
  shieldIcon: { marginTop: 1 },
  disclaimerText: { fontSize: 13.5, lineHeight: 20, color: E.textSecondary, flex: 1 },
});

function HomeIndicator() {
  return <View style={indicatorStyles.bar} />;
}

const indicatorStyles = StyleSheet.create({
  bar: { position: 'absolute', bottom: 8, left: '50%', marginLeft: -67, width: 134, height: 4, borderRadius: 100, backgroundColor: '#3a3a3a', opacity: 0.55, zIndex: 6 },
});

export default function EvidenceVaultScreen({ navigation, route }) {
  const [items, setItems] = useState([]);
  const [filter, setFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState([]);
  const [multiSelect, setMultiSelect] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState(null);
  const [showAddOptions, setShowAddOptions] = useState(false);
  const [uploading, setUploading] = useState(false);
  const hasLoadedRef = useRef(false);
  const { width: SCREEN_W } = useWindowDimensions();
  const cappedWidth = Platform.OS === 'web' ? Math.min(SCREEN_W, 390) : SCREEN_W;
  const ITEM_SIZE = (cappedWidth - 32 - GAP * (COLS - 1)) / COLS;
  const filtered = filter === 'all' ? items : items.filter((i) => i.type === filter);
  const staggerAnimations = useStaggeredEntrance(filtered.length);

  useFocusEffect(useCallback(() => { loadItems(); }, []));

  const loadItems = async () => {
    try {
      // Only the very first load shows the full-screen spinner; refocuses
      // refresh silently so returning to the vault doesn't flash.
      if (!hasLoadedRef.current) setLoading(true);
      setError(null);
      if (await isDevMode()) { const local = await getLocalEvidence(); setItems(local); }
      else { const data = await getItems(COLLECTIONS.EVIDENCE); setItems(data); }
      hasLoadedRef.current = true;
    } catch (err) { console.error('Evidence Vault error:', err); setError(err.message || 'Failed to load evidence'); }
    finally { setLoading(false); }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      if (await isDevMode()) { const local = await getLocalEvidence(); setItems(local); }
      else { const data = await getItems(COLLECTIONS.EVIDENCE); setItems(data); }
      setError(null);
    } catch (err) { console.error('Evidence Vault refresh error:', err); setError(err.message || 'Failed to refresh'); }
    finally { setRefreshing(false); }
  }, []);

  const handleDelete = (id) => {
    const doDelete = async () => {
      try {
        if (id.startsWith('local_')) { await deleteLocalEvidence(id); }
        else { await deleteItem(COLLECTIONS.EVIDENCE, id); }
        loadItems();
      } catch (err) { showAlert('Error', err.message || 'Failed to delete'); }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm('Delete this evidence item?')) doDelete();
      return;
    }
    showAlert('Delete Evidence', 'Are you sure?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const toggleSelect = (id) => { setSelectedIds((prev) => prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]); };

  const handleUpload = async () => {
    setShowAddOptions(false);
    if (Platform.OS === 'web') {
      const file = await pickFileWeb();
      if (!file) return;
      setUploading(true);
      try {
        if (await isDevMode()) {
          const mime = file.type || '';
          let type = 'document';
          if (mime.startsWith('image/')) type = 'photo';
          else if (mime.startsWith('video/')) type = 'video';
          else if (mime.startsWith('audio/')) type = 'audio';
          let fileUrl = await readFileAsDataUrl(file);
          if (type !== 'photo' && type !== 'video' && fileUrl.length > 4 * 1024 * 1024) {
            showAlert('File Too Large', 'This file exceeds the local storage limit for documents. Try a smaller file.');
            setUploading(false); return;
          }
          // Grid thumbnails keep the vault light when full photos are stored
          // locally as data URLs.
          const thumbUrl = type === 'photo' ? await makeThumbFromDataUrl(fileUrl) : null;
          await addLocalEvidence({ type, title: file.name || 'Uploaded document', file_url: fileUrl, thumb_url: thumbUrl, file_path: '', captured_at: new Date().toISOString(), gps_location: null, note: '', source: 'upload' });
        } else {
          const uploadResult = await uploadFileBlob('evidence-file', 'upload', file);
          if (!uploadResult.success) { showAlert('Upload Failed', uploadResult.error || 'Could not upload file.'); setUploading(false); return; }
          await addItem(COLLECTIONS.EVIDENCE, evidencePayloadFromFile(file, uploadResult));
        }
        await loadItems();
      } catch (err) {
        if (err?.name === 'QuotaExceededError' || err?.message?.includes('quota')) { showAlert('Storage Full', 'Local storage is full. Delete some evidence items and try again.'); }
        else { showAlert('Upload Failed', err.message || 'Could not save evidence'); }
      } finally { setUploading(false); }
      return;
    }
    const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images', 'videos'], quality: 0.8 });
    if (result.canceled) return;
    setUploading(true);
    try {
      const asset = result.assets[0];
      const timestamp = new Date().toISOString();
      if (await isDevMode()) {
        await addLocalEvidence({ type: asset.type === 'video' ? 'video' : 'photo', file_url: asset.uri, file_path: '', captured_at: timestamp, gps_location: null, note: '', source: 'upload' });
      } else {
        const uploadResult = await uploadFile('evidence-file', 'upload', asset.uri);
        if (!uploadResult.success) { showAlert('Upload Failed', uploadResult.error || 'Could not upload file.'); setUploading(false); return; }
        await addItem(COLLECTIONS.EVIDENCE, { type: asset.type === 'video' ? 'video' : 'photo', file_url: uploadResult.url, file_path: uploadResult.path, captured_at: timestamp, gps_location: null, note: '', source: 'upload' });
      }
      await loadItems();
    } catch (err) { showAlert('Upload Failed', err.message || 'Could not save evidence'); }
    finally { setUploading(false); }
  };

  const renderItem = ({ item, index }) => {
    const isSelected = selectedIds.includes(item.id);
    return (
      <Animated.View style={createStaggeredStyle(index, staggerAnimations[index])}>
        <PressableScale
          style={[gridItemStyle, isSelected && styles.gridItemSelected]}
          onLongPress={() => { setMultiSelect(true); setSelectedIds([item.id]); }}
          onPress={() => {
            if (multiSelect) {
              toggleSelect(item.id);
            } else {
              navigation.navigate('EvidenceDetail', { evidenceId: item.id });
            }
          }}
          accessibilityLabel={`Evidence item: ${FILTER_LABELS[item.type] || item.type}, ${new Date(item.captured_at || item.created_at).toLocaleDateString()}`}
          accessibilityRole="button" accessibilityHint="Opens evidence details"
          accessibilityState={{ selected: isSelected }}
        >
          {item.file_url && (item.type === 'photo' || item.type === 'video') ? (
            <Image source={{ uri: item.thumb_url || item.file_url }} style={thumbnailStyle} accessible accessibilityLabel={`Evidence thumbnail: ${FILTER_LABELS[item.type] || item.type}`} />
          ) : (
            <View style={placeholderThumbStyle}>
              <Ionicons name={TYPE_ICONS[item.type] || 'help-outline'} size={28} color={TYPE_COLORS[item.type] || COLORS.textSecondary} />
            </View>
          )}
          {item.gps_location && (
            <View style={styles.gpsBadge}><Text style={styles.gpsText}>GPS</Text></View>
          )}
          <Text style={styles.dateText} numberOfLines={1}>{item.title || new Date(item.captured_at || item.created_at).toLocaleDateString()}</Text>
          {multiSelect && (
            <View style={[styles.checkbox, isSelected && styles.checkboxSelected]}>
              {isSelected && <Ionicons name="checkmark" size={14} color={COLORS.white} />}
            </View>
          )}
          {!multiSelect && (
            <Pressable
              style={styles.deleteItemBtn}
              onPress={() => handleDelete(item.id)}
              hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
              accessibilityLabel="Delete evidence"
              accessibilityRole="button"
            >
              <Ionicons name="close" size={12} color={COLORS.white} />
            </Pressable>
          )}
        </PressableScale>
      </Animated.View>
    );
  };

  const gridItemStyle = { width: ITEM_SIZE, marginBottom: GAP, borderRadius: RADIUS.md, overflow: 'hidden', backgroundColor: E.surface, marginRight: GAP, ...SHADOWS.sm };
  const thumbnailStyle = { width: ITEM_SIZE, height: ITEM_SIZE };
  const placeholderThumbStyle = { width: ITEM_SIZE, height: ITEM_SIZE, alignItems: 'center', justifyContent: 'center', backgroundColor: E.surface2 };

  const renderSheet = () => (
    <View style={styles.sheet}>
      <View style={styles.sheetHandle} />
      <Text style={styles.sheetTitle}>Add Evidence</Text>
      <PressableScale style={styles.sheetOption} onPress={handleUpload} disabled={uploading}
        accessibilityLabel="Upload document" accessibilityRole="button" accessibilityHint="Opens file picker to upload a document">
        <View style={[styles.sheetIcon, { backgroundColor: COLORS.blueMuted }]}>
          <Ionicons name="cloud-upload-outline" size={22} color={COLORS.blue} />
        </View>
        <View style={styles.sheetOptionText}>
          <Text style={styles.sheetOptionTitle} numberOfLines={2}>{uploading ? 'Uploading\u2026' : 'Upload Document'}</Text>
          <Text style={styles.sheetOptionDesc} numberOfLines={1}>Pick a file or photo from your device</Text>
        </View>
        <Ionicons name="chevron-forward" size={20} color={COLORS.textMuted} />
      </PressableScale>
      <PressableScale style={styles.sheetCancel} onPress={() => setShowAddOptions(false)}
        accessibilityLabel="Cancel" accessibilityRole="button">
        <Text style={styles.sheetCancelText}>Cancel</Text>
      </PressableScale>
    </View>
  );

  return (
    <View style={styles.container}>
      <View style={styles.grain} pointerEvents="none" />

      <View style={styles.topbar}>
        <PressableScale style={styles.iconBtn} onPress={() => navigation.goBack()} accessibilityLabel="Go back" accessibilityRole="button">
          <Ionicons name="chevron-back" size={22} color={E.accent2} />
        </PressableScale>
        <Text style={styles.title}><Text>Evidence </Text><Text style={styles.titleAccent}>Vault</Text></Text>
        {multiSelect ? (
          <PressableScale onPress={() => { setMultiSelect(false); setSelectedIds([]); }} accessibilityLabel="Cancel multi-select" accessibilityRole="button">
            <Text style={styles.cancelBtn}>Cancel</Text>
          </PressableScale>
        ) : (
          <View style={styles.countBadge}><Text style={styles.count}>{items.length}</Text></View>
        )}
      </View>

      <View style={styles.filterRow}>
        {ROW1.map((f) => { const active = filter === f; return (
          <PressableScale key={f} style={[styles.chip, active && styles.chipActive]}
            onPress={() => { Haptics.selectionAsync(); setFilter(f); }}
            accessibilityLabel={`Filter by ${FILTER_LABELS[f]}`} accessibilityRole="button">
            {FILTER_ICONS[f] && <Ionicons name={FILTER_ICONS[f]} size={14} color={active ? E.accent2 : '#e7e5e3'} style={{ opacity: active ? 1 : 0.85 }} />}
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{FILTER_LABELS[f]}</Text>
          </PressableScale>
        );})}
      </View>
      <View style={[styles.filterRow, { paddingTop: 0, marginTop: 0 }]}>
        {ROW2.map((f) => { const active = filter === f; return (
          <PressableScale key={f} style={[styles.chip, active && styles.chipActive]}
            onPress={() => { Haptics.selectionAsync(); setFilter(f); }}
            accessibilityLabel={`Filter by ${FILTER_LABELS[f]}`} accessibilityRole="button">
            {FILTER_ICONS[f] && <Ionicons name={FILTER_ICONS[f]} size={14} color={active ? E.accent2 : '#e7e5e3'} style={{ opacity: active ? 1 : 0.85 }} />}
            <Text style={[styles.chipText, active && styles.chipTextActive]}>{FILTER_LABELS[f]}</Text>
          </PressableScale>
        );})}
      </View>

      {uploading && (
        <View style={styles.uploadBanner}>
          <ActivityIndicator size="small" color={E.accent2} />
          <Text style={styles.uploadBannerText}>Uploading…</Text>
        </View>
      )}

      {multiSelect && selectedIds.length > 0 && (
        <View style={styles.actionBar}>
          <GradientButton title={`Letter (${selectedIds.length})`}
            onPress={() => { navigation.navigate('LetterGenerator', { evidenceIds: selectedIds }); setMultiSelect(false); setSelectedIds([]); }}
            variant="info" size="sm" style={styles.actionBtn}
            accessibilityLabel={`Generate Letter with ${selectedIds.length} items`} accessibilityHint="Create a letter from selected evidence" />
        </View>
      )}

      <FlatList
        data={filtered}
        renderItem={renderItem}
        keyExtractor={(item) => item.id}
        numColumns={COLS}
        contentContainerStyle={styles.grid}
        columnWrapperStyle={{ gap: GAP }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={E.accent} />}
        ListEmptyComponent={
          loading ? (
            <View style={styles.emptyState}><ActivityIndicator size="large" color={E.accent} /></View>
          ) : error ? (
            error === 'DATABASE_SETUP_REQUIRED' ? (
              <View style={styles.emptyState}>
                <Ionicons name="construct-outline" size={48} color={E.textSecondary} />
                <Text style={[styles.emptyText, { color: E.textPrimary, fontSize: 16, fontWeight: '600', marginTop: 12 }]}>Database Setup Required</Text>
                <Text style={[styles.emptySubtext, { textAlign: 'center', maxWidth: 280, marginTop: 8 }]}>The Evidence Vault needs database tables to be created in Supabase.</Text>
                <View style={{ flexDirection: 'row', alignItems: 'center', marginTop: 12 }}>
                  <Ionicons name="book-outline" size={16} color={E.accent} style={{ marginRight: 6 }} />
                  <Text style={[styles.emptySubtext, { color: E.accent }]}>See DATABASE_SETUP.md for instructions</Text>
                </View>
                <PressableScale style={styles.retryBtn} onPress={loadItems} accessibilityLabel="Retry loading evidence" accessibilityRole="button">
                  <Text style={styles.retryBtnText}>Retry</Text>
                </PressableScale>
              </View>
            ) : (
              <View style={styles.emptyState}>
                <Text style={[styles.emptyText, { color: COLORS.red, fontSize: 16, fontWeight: '600' }]}>{error}</Text>
                <PressableScale style={styles.retryBtnSmall} onPress={loadItems} accessibilityLabel="Retry loading evidence" accessibilityRole="button">
                  <Text style={[styles.emptySubtext, { color: E.accent }]}>Retry</Text>
                </PressableScale>
              </View>
            )
          ) : (
            <EmptyEvidence />
          )
        }
        ListFooterComponent={
          items.length > 0 ? (
            <View style={{ paddingBottom: 100, paddingTop: 20, paddingHorizontal: 32 }}>
              <View style={styles.footerDisclaimer}>
                <Ionicons name="shield-checkmark-outline" size={20} color={E.accent2} style={{ marginTop: 1 }} />
                <Text style={styles.footerDisclaimerText}>This is Legal Advice, check the app's policy page or talk to a lawyer</Text>
              </View>
            </View>
          ) : null
        }
      />

      <PressableScale style={styles.fab} onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium); setShowAddOptions(true); }}
        accessibilityLabel="Add evidence" accessibilityRole="button">
        <LinearGradient colors={[E.accent2, E.accent, E.accentDeep]} start={{ x: 0.3, y: 0.25 }} end={{ x: 1, y: 1 }} style={StyleSheet.absoluteFill} />
        <Ionicons name="add" size={26} color="#fff" style={styles.fabIcon} />
      </PressableScale>

      <HomeIndicator />

      {Platform.OS === 'web' ? (
        showAddOptions ? (
          <PressableScale style={styles.sheetOverlayWeb} onPress={() => setShowAddOptions(false)}
            accessibilityLabel="Close add evidence menu" accessibilityRole="button">
            {renderSheet()}
          </PressableScale>
        ) : null
      ) : (
        <Modal visible={showAddOptions} transparent animationType="fade" accessible accessibilityViewIsModal>
          <PressableScale style={styles.sheetOverlay} onPress={() => setShowAddOptions(false)}
            accessibilityLabel="Close add evidence menu" accessibilityRole="button">
            {renderSheet()}
          </PressableScale>
        </Modal>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: E.bg },
  grain: { ...StyleSheet.absoluteFillObject, opacity: 0.035, backgroundColor: 'transparent', zIndex: 30 },

  uploadBanner: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8,
    marginHorizontal: 24, marginBottom: 10, paddingVertical: 8, borderRadius: 12,
    backgroundColor: E.surface, borderWidth: 1, borderColor: E.accentRing,
  },
  uploadBannerText: { color: E.textSecondary, fontSize: 12.5, fontWeight: '600' },

  topbar: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: 24, paddingTop: 56, paddingBottom: 12 },
  iconBtn: { width: 46, height: 46, borderRadius: 23, backgroundColor: E.surface, borderWidth: 1.5, borderColor: E.accentRing, alignItems: 'center', justifyContent: 'center' },
  title: { fontSize: 26, fontWeight: '800', color: E.textPrimary, letterSpacing: -0.5 },
  titleAccent: { color: E.accent2 },
  cancelBtn: { color: E.accent2, fontSize: 14, fontWeight: '600' },
  countBadge: { backgroundColor: E.accentSoft, paddingHorizontal: 10, paddingVertical: 4, borderRadius: 12, borderWidth: 1, borderColor: E.accentRing },
  count: { color: E.accent2, fontSize: 13, fontWeight: '600' },

  filterRow: { flexDirection: 'row', paddingHorizontal: 20, paddingVertical: 4, gap: 7 },
  chip: { flexDirection: 'row', alignItems: 'center', gap: 6, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 100, backgroundColor: E.surface, borderWidth: 1.5, borderColor: E.borderSoft },
  chipActive: { backgroundColor: E.accentSoft, borderColor: E.accent },
  chipText: { color: '#e7e5e3', fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: E.accent2 },

  grid: { paddingHorizontal: 16, paddingBottom: 100 },
  gridItemSelected: { borderWidth: 2, borderColor: E.accent },
  gpsBadge: { position: 'absolute', top: 4, right: 4, backgroundColor: COLORS.greenMuted, paddingHorizontal: 6, paddingVertical: 3, borderRadius: 6, borderWidth: 1, borderColor: COLORS.greenMuted },
  gpsText: { color: COLORS.green, fontSize: 12, fontWeight: '700' },
  dateText: { color: E.textSecondary, fontSize: 12, padding: 6 },
  checkbox: { position: 'absolute', top: 4, left: 4, width: 22, height: 22, borderRadius: 11, borderWidth: 2, borderColor: COLORS.border, alignItems: 'center', justifyContent: 'center', backgroundColor: COLORS.overlayLight },
  checkboxSelected: { backgroundColor: E.accent, borderColor: E.accent, ...SHADOWS.glowOrangeSubtle },
  deleteItemBtn: {
    position: 'absolute', top: 4, right: 4,
    width: 22, height: 22, borderRadius: 11,
    backgroundColor: 'rgba(0, 0, 0, 0.6)',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: 'rgba(255, 255, 255, 0.2)',
  },

  emptyState: { alignItems: 'center', paddingTop: 60 },
  emptyText: { color: E.textPrimary, marginBottom: 4 },
  emptySubtext: { color: E.textSecondary, fontSize: 13 },

  footerDisclaimer: { flexDirection: 'row', alignItems: 'flex-start', gap: 12, backgroundColor: E.surfaceWarm, borderWidth: 1, borderColor: E.border, borderRadius: 22, padding: 16, maxWidth: 400 },
  footerDisclaimerText: { fontSize: 13.5, lineHeight: 20, color: E.textSecondary, flex: 1 },

  retryBtn: { marginTop: 16, backgroundColor: E.accent, paddingHorizontal: 20, paddingVertical: 10, borderRadius: RADIUS.sm, ...SHADOWS.glowOrangeSubtle },
  retryBtnText: { color: '#fff', fontSize: 14, fontWeight: '600' },
  retryBtnSmall: { marginTop: 12, paddingVertical: 8, paddingHorizontal: 16 },

  fab: { position: 'absolute', bottom: 60, right: 24, width: 64, height: 64, borderRadius: 32, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  fabIcon: { zIndex: 2 },

  actionBar: { flexDirection: 'row', paddingHorizontal: 16, paddingBottom: 12, gap: 8 },
  actionBtn: { flex: 1 },

  sheetOverlay: { flex: 1, backgroundColor: COLORS.overlay, justifyContent: 'flex-end' },
  sheetOverlayWeb: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: COLORS.overlay, justifyContent: 'flex-end', zIndex: 50, elevation: 50 },
  sheet: { width: '100%'
    , maxWidth: 480, alignSelf: 'stretch'
    , paddingHorizontal: 16, paddingTop: 12, paddingBottom: 36, backgroundColor: E.surface
    , borderTopLeftRadius: RADIUS['2xl']
    , borderTopRightRadius: RADIUS['2xl']
    , ...SHADOWS.xl },
  sheetHandle: { width: 40, height: 4, borderRadius: 2, backgroundColor: '#3a3a3a', alignSelf: 'center', marginBottom: 12 },
  sheetTitle: { color: E.textPrimary, fontSize: 18, fontWeight: '700', textAlign: 'center', marginBottom: 16 },
  sheetOption: { width: '100%', flexDirection: 'row', alignItems: 'center', flexShrink: 1, paddingVertical: 14, paddingHorizontal: 12, borderRadius: RADIUS.lg, backgroundColor: E.surface2, borderWidth: 1, borderColor: E.borderSoft, marginBottom: 10 },
  sheetIcon: { width: 44, height: 44, borderRadius: RADIUS.md, alignItems: 'center', justifyContent: 'center', marginRight: 12, flexShrink: 0 },
  sheetOptionText: { flex: 1, flexShrink: 1 },
  sheetOptionTitle: { color: E.textPrimary, fontSize: 15, fontWeight: '600', flexWrap: 'wrap' },
  sheetOptionDesc: { color: E.textSecondary, fontSize: 12, marginTop: 2, flexWrap: 'wrap' },
  sheetCancel: { paddingVertical: 12, alignItems: 'center', marginTop: 6 },
  sheetCancelText: { color: E.textSecondary, fontSize: 14 },
});