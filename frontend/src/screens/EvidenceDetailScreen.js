import React, { useState, useEffect, useRef } from 'react';
import {
  View, Text, StyleSheet, TextInput, Image, ScrollView,
  KeyboardAvoidingView, Platform, ActivityIndicator, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../constants/theme';
import { getItem, updateItem, deleteItem, COLLECTIONS } from '../local/database';
import { getLocalEvidence, deleteLocalEvidence, updateLocalEvidence } from '../local/localStore';
import { sanitizeNote } from '../utils/sanitize';
import ScreenHeader from '../components/ui/ScreenHeader';
import PressableScale from '../components/ui/PressableScale';
import GradientButton from '../components/ui/GradientButton';
import DisclaimerBanner from '../components/ui/DisclaimerBanner';
import { showAlert } from '../utils/alert';

export default function EvidenceDetailScreen({ navigation, route }) {
  const { evidenceId } = route.params ?? {};
  const [item, setItem] = useState(null);
  const [editing, setEditing] = useState(false);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    loadItem();
  }, []);

  const loadItem = async () => {
    try {
      setLoading(true);
      setError(null);
      let data = null;
      if (evidenceId && evidenceId.startsWith('local_')) {
        const localItems = await getLocalEvidence();
        data = localItems.find(i => i.id === evidenceId) || null;
      } else {
        data = await getItem(COLLECTIONS.EVIDENCE, evidenceId);
      }
      if (data) {
        setItem(data);
        setNote(data.note || '');
        Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
      } else {
        setError('Evidence item not found');
      }
    } catch (err) {
      setError(err.message || 'Failed to load evidence');
    } finally {
      setLoading(false);
    }
  };

  const saveNote = async () => {
    try {
      const cleanedNote = sanitizeNote(note);
      if (evidenceId && evidenceId.startsWith('local_')) {
        // Route through the store's serialized write queue so concurrent
        // saves (vault uploads, camera captures) can't drop this note.
        const updated = await updateLocalEvidence(evidenceId, { note: cleanedNote });
        if (!updated) throw new Error('Evidence item not found');
        setItem(updated);
      } else {
        await updateItem(COLLECTIONS.EVIDENCE, evidenceId, { note: cleanedNote });
        setItem((prev) => ({ ...prev, note: cleanedNote }));
      }
      setEditing(false);
    } catch (err) {
      showAlert('Error', err.message || 'Failed to save note');
    }
  };

  const handleDelete = () => {
    const doDelete = async () => {
      try {
        if (evidenceId && evidenceId.startsWith('local_')) {
          await deleteLocalEvidence(evidenceId);
        } else {
          await deleteItem(COLLECTIONS.EVIDENCE, evidenceId);
        }
        navigation.goBack();
      } catch (err) {
        showAlert('Error', err.message || 'Failed to delete');
      }
    };
    if (Platform.OS === 'web' && typeof window !== 'undefined') {
      if (window.confirm('Delete this evidence? This cannot be undone.')) doDelete();
      return;
    }
    showAlert('Delete Evidence', 'This cannot be undone.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Delete', style: 'destructive', onPress: doDelete },
    ]);
  };

  const deleteAction = (
    <PressableScale
      onPress={handleDelete}
      style={styles.deleteBtn}
      accessibilityLabel="Delete evidence"
      accessibilityRole="button"
      accessibilityHint="Permanently deletes this evidence item"
    >
      <Ionicons name="trash-outline" size={20} color={COLORS.red} />
    </PressableScale>
  );

  if (loading) return (
    <View style={styles.container}>
      <ScreenHeader title="Evidence Details" onBack={() => navigation.goBack()} />
      <ActivityIndicator size="large" color={COLORS.accent} style={{ marginTop: 120 }} />
    </View>
  );

  if (error) return (
    <View style={styles.container}>
      <ScreenHeader title="Evidence Details" onBack={() => navigation.goBack()} rightAction={deleteAction} />
      <View style={styles.errorContainer}>
        <Ionicons name="warning-outline" size={32} color={COLORS.red} style={styles.errorIcon} />
        <Text style={styles.errorText}>{error}</Text>
        <PressableScale
          onPress={loadItem}
          style={styles.retryBtn}
          accessibilityLabel="Retry loading evidence"
          accessibilityRole="button"
        >
          <Text style={styles.retryText}>Retry</Text>
        </PressableScale>
      </View>
    </View>
  );

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <View style={styles.container}>
        <ScreenHeader
          title="Evidence Details"
          onBack={() => navigation.goBack()}
          rightAction={deleteAction}
        />

        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={{ opacity: fadeAnim }}>
            {item.file_url && (
              <Image
                source={{ uri: item.file_url }}
                style={styles.image}
                resizeMode="cover"
                accessibilityLabel="Evidence photo"
              />
            )}

            <View style={styles.infoCard}>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Type</Text>
                <Text style={styles.value}>{item.type?.replace('_', ' ')}</Text>
              </View>
              <View style={styles.infoRow}>
                <Text style={styles.label}>Captured</Text>
                <Text style={styles.value}>{new Date(item.captured_at || item.created_at).toLocaleString()}</Text>
              </View>
              {item.created_at && (
                <View style={styles.infoRow}>
                  <Text style={styles.label}>Uploaded</Text>
                  <Text style={styles.value}>{new Date(item.created_at).toLocaleString()}</Text>
                </View>
              )}
              {item.gps_location && (
                <View style={styles.infoRow}>
                  <Text style={styles.label}>GPS</Text>
                  <Text style={styles.value}>{item.gps_location?.lat?.toFixed(4) ?? 'N/A'}, {item.gps_location?.lng?.toFixed(4) ?? 'N/A'}</Text>
                </View>
              )}
              <View style={[styles.infoRow, styles.infoRowLast]}>
                <Text style={styles.label}>Source</Text>
                <Text style={styles.value}>{item.source || 'upload'}</Text>
              </View>
            </View>

            <View style={styles.noteCard}>
              <View style={styles.noteHeader}>
                <Text style={styles.noteTitle}>Note</Text>
                {!editing && (
                  <PressableScale
                    onPress={() => setEditing(true)}
                    style={styles.editBtn}
                    accessibilityLabel="Edit note"
                    accessibilityRole="button"
                    accessibilityHint="Enables editing for the note"
                  >
                    <Text style={styles.editBtnText}>Edit</Text>
                  </PressableScale>
                )}
              </View>
              {editing ? (
                <View>
                  <TextInput
                    style={styles.noteInput}
                    value={note}
                    onChangeText={setNote}
                    multiline
                    placeholderTextColor={COLORS.textMuted}
                    accessibilityLabel="Evidence note"
                    accessibilityRole="text"
                  />
                  <View style={styles.noteActions}>
                    <PressableScale
                      onPress={() => { setEditing(false); setNote(item.note || ''); }}
                      style={styles.cancelBtn}
                      accessibilityLabel="Cancel editing"
                      accessibilityRole="button"
                      accessibilityHint="Cancels editing"
                    >
                      <Text style={styles.cancelBtnText}>Cancel</Text>
                    </PressableScale>
                    <PressableScale
                      onPress={saveNote}
                      style={styles.saveNoteBtn}
                      accessibilityLabel="Save note"
                      accessibilityRole="button"
                      accessibilityHint="Saves the note"
                    >
                      <Text style={styles.saveNoteBtnText}>Save</Text>
                    </PressableScale>
                  </View>
                </View>
              ) : (
                <Text style={styles.noteText}>{item.note || 'No note added'}</Text>
              )}
            </View>

            <View style={styles.actions}>
              <GradientButton
                title="Generate Letter"
                variant="info"
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  navigation.navigate('LetterGenerator', { evidenceIds: [evidenceId] });
                }}
                full
                style={styles.actionBtn}
                accessibilityLabel="Generate Letter"
                accessibilityHint="Generates a letter using this evidence"
              />
            </View>

            <DisclaimerBanner
              text="This is Legal Advice, check the app's policy page or talk to a lawyer"
              variant="default"
              style={styles.disclaimer}
            />
          </Animated.View>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
    paddingTop: 100,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  deleteBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.redMuted,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorContainer: {
    alignItems: 'center',
    paddingTop: 100,
  },
  errorIcon: {
    marginBottom: 12,
  },
  errorText: {
    color: COLORS.red,
    fontSize: 14,
    marginBottom: 16,
    textAlign: 'center',
  },
  retryBtn: {
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  retryText: {
    color: COLORS.orange,
    fontSize: 14,
    fontWeight: '600',
  },
  image: {
    width: '100%',
    height: 300,
    backgroundColor: COLORS.surfaceLighter,
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    borderRadius: RADIUS.xl,
    overflow: 'hidden',
  },
  infoCard: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    ...SHADOWS.sm,
  },
  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  infoRowLast: {
    borderBottomWidth: 0,
  },
  label: {
    color: COLORS.textSecondary,
    fontSize: 13,
    fontWeight: '500',
  },
  value: {
    color: COLORS.textPrimary,
    fontSize: 13,
    fontWeight: '600',
    textTransform: 'capitalize',
  },
  noteCard: {
    marginHorizontal: SPACING.lg,
    marginTop: SPACING.lg,
    marginBottom: SPACING.lg,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    ...SHADOWS.sm,
  },
  noteHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: SPACING.sm + 2,
  },
  noteTitle: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '700',
  },
  editBtn: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: RADIUS.sm,
    backgroundColor: COLORS.orangeMuted,
  },
  editBtnText: {
    color: COLORS.orange,
    fontSize: 14,
    fontWeight: '600',
  },
  noteText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    lineHeight: 22,
  },
  noteInput: {
    backgroundColor: COLORS.surfaceLight,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    color: COLORS.textPrimary,
    fontSize: 14,
    minHeight: 80,
    textAlignVertical: 'top',
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  noteActions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    gap: SPACING.md,
    marginTop: SPACING.sm + 2,
  },
  cancelBtn: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelBtnText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  saveNoteBtn: {
    paddingHorizontal: 20,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    backgroundColor: COLORS.orange,
  },
  saveNoteBtnText: {
    color: COLORS.white,
    fontSize: 14,
    fontWeight: '600',
  },
  actions: {
    flexDirection: 'row',
    paddingHorizontal: SPACING.lg,
    gap: SPACING.md,
  },
  actionBtn: {
    flex: 1,
  },
  disclaimer: {
    marginTop: SPACING.xl,
  },
});
