import React, { useState, useCallback } from 'react';
/* global document, FileReader, File */
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Image,
  Animated,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Path, Circle, Rect } from 'react-native-svg';
import * as ImagePicker from 'expo-image-picker';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS } from '../constants/theme';
import { addItem, COLLECTIONS } from '../local/database';
import { uploadFile, uploadFileBlob } from '../services/storage';
import { getCurrentUser } from '../services/auth';
import { addLocalEvidence } from '../local/localStore';
import { extractFileTextWeb, extractFileTextNative } from '../utils/docText';
import { buildTempRag, answerDocumentQuestion, deleteDocSession } from '../policy/docRag';
import { useFadeIn, useSlideUp } from '../utils/animations';
import { showAlert, confirmAsync } from '../utils/alert';
import { base64ToUint8Array } from '../utils/base64';
import PressableScale from '../components/ui/PressableScale';
import DocChat from '../components/DocChat';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const ORANGE_1 = '#ff9a45';
const ORANGE_2 = '#ff7a1f';

function BackArrowIcon() {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M15 18l-6-6 6-6"
        stroke={ORANGE_2}
        strokeWidth={2.4}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function CameraIcon({ color }) {
  return (
    <Svg width={21} height={21} viewBox="0 0 24 24" fill="none">
      <Path
        d="M4 8h3l1.5-2h7L17 8h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Circle cx="12" cy="13" r="3.4" stroke={color} strokeWidth={1.8} />
    </Svg>
  );
}

function UploadIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path
        d="M7 18a4 4 0 0 1-1-7.874A5 5 0 0 1 15.9 8.02 4.5 4.5 0 0 1 17.5 18H7z"
        stroke={color}
        strokeWidth={1.8}
        strokeLinejoin="round"
      />
      <Path
        d="M12 11v6M9.5 13.5 12 11l2.5 2.5"
        stroke={color}
        strokeWidth={1.8}
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </Svg>
  );
}

function ShieldInfoIcon({ color }) {
  return (
    <Svg width={26} height={26} viewBox="0 0 24 24" fill="none">
      <Path
        d="M12 2 4 5v6c0 5 3.4 8.4 8 10 4.6-1.6 8-5 8-10V5l-8-3z"
        stroke={color}
        strokeWidth={1.6}
        strokeLinejoin="round"
      />
      <Rect x="9" y="11" width="6" height="5" rx="1" stroke={color} strokeWidth={1.6} />
      <Path d="M10.3 11V9.3a1.7 1.7 0 0 1 3.4 0V11" stroke={color} strokeWidth={1.6} />
    </Svg>
  );
}

function BackgroundArt() {
  return (
    <Image
      source={require('../../assets/glowgb.jpg')}
      style={styles.bgImage}
      resizeMode="cover"
      pointerEvents="none"
    />
  );
}

function pickFileWeb(accept) {
  return new Promise(resolve => {
    if (Platform.OS !== 'web' || typeof document === 'undefined') {
      resolve(null);
      return;
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = () => {
      const f = input.files && input.files[0];
      resolve(f || null);
    };
    input.addEventListener('cancel', () => resolve(null));
    input.click();
  });
}

async function isDevMode() {
  const user = await getCurrentUser();
  return !user;
}

// Native document picks are only kept as a URI during analysis; remember it
// so "Save to Vault" can still upload the original file.
function mimeTypeFromName(name) {
  const ext = (String(name || '').split('.').pop() || '').toLowerCase();
  const map = {
    pdf: 'application/pdf',
    docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    doc: 'application/msword',
    txt: 'text/plain',
    md: 'text/markdown',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    png: 'image/png',
    webp: 'image/webp',
  };
  return map[ext] || 'application/octet-stream';
}

export default function DocumentAnalyzerScreen({ navigation }) {
  const [image, setImage] = useState(null);
  const [fileName, setFileName] = useState(null);
  const [fileDataUrl, setFileDataUrl] = useState(null);
  const [processing, setProcessing] = useState(false);
  const [processStep, setProcessStep] = useState(null);
  const [processError, setProcessError] = useState(null);
  const [session, setSession] = useState(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showText, setShowText] = useState(false);
  const fadeAnim = useFadeIn(400);
  const slideAnim = useSlideUp(30, 400, 100);
  const insets = useSafeAreaInsets();
  const fileDataUrlRef = React.useRef(null);
  const nativeFileRef = React.useRef(null);

  const resetAll = useCallback(() => {
    setImage(null);
    setFileName(null);
    setFileDataUrl(null);
    setProcessError(null);
    setSession(null);
    setShowText(false);
    fileDataUrlRef.current = null;
    nativeFileRef.current = null;
  }, []);

  const processAsset = async ({ title, type, text, pages, file_url, file_path }) => {
    setProcessing(true);
    try {
      setProcessStep('Building knowledge base…');
      const newSession = await buildTempRag({ text, pages, type, title, file_url, file_path });
      setSession(newSession);
    } catch (err) {
      console.error('[DocumentAnalyzer] RAG build failed:', err);
      setProcessError(err?.message || 'Failed to process document.');
    } finally {
      setProcessing(false);
      setProcessStep(null);
    }
  };

  const handleSelected = async ({ title, type, extractResult, file_url, file_path }) => {
    if (!extractResult || !extractResult.success) {
      setProcessError(extractResult?.error || 'Could not read this file.');
      setProcessing(false);
      return;
    }
    await processAsset({
      title,
      type,
      text: extractResult.text,
      pages: extractResult.pages,
      file_url,
      file_path,
    });
  };

  const pickImage = async useCamera => {
    try {
      const method = useCamera
        ? ImagePicker.launchCameraAsync
        : ImagePicker.launchImageLibraryAsync;
      const res = await method({
        mediaTypes: ['images'],
        quality: 0.7,
        base64: true,
      });
      if (res.canceled || !res.assets?.[0]) return;
      await handlePhotoAsset(
        res.assets[0],
        res.assets[0].fileName || res.assets[0].uri.split('/').pop()
      );
    } catch (err) {
      showAlert('Error', 'Failed to pick image. Please check permissions.');
    }
  };

  const handlePhotoAsset = async (asset, name) => {
    await cleanupBeforeReplace();

    setImage(asset);
    setFileName(name || 'photo.jpg');
    setFileDataUrl(asset.base64 ? `data:image/jpeg;base64,${asset.base64}` : asset.uri);
    nativeFileRef.current = { uri: asset.uri, name: name || 'photo.jpg' };
    setProcessError(null);
    setSession(null);

    setProcessing(true);
    setProcessStep('Extracting text with OCR…');
    try {
      const dev = await isDevMode();
      let fileUrl = null;
      let filePath = null;
      if (!dev) {
        // Logged in: upload the photo first. On web the picker hands back a
        // blob/data URI that expo-file-system cannot read — go through Blob.
        let uploadResult;
        if (Platform.OS === 'web') {
          const blob = await (await fetch(asset.uri)).blob();
          const file = new File([blob], name || 'photo.jpg', {
            type: blob.type || 'image/jpeg',
          });
          uploadResult = await uploadFileBlob('evidence-file', 'documents', file);
        } else {
          uploadResult = await uploadFile('evidence-file', 'documents', asset.uri);
        }
        if (!uploadResult.success) {
          setProcessError(uploadResult.error || 'Upload failed');
          return;
        }
        fileUrl = uploadResult.url;
        filePath = uploadResult.path;
      }
      const { extractTextFromImage } = await import('../utils/ocr');
      const ocr = await extractTextFromImage(asset.base64);
      if (!ocr.success) {
        setProcessError(ocr.error);
        return;
      }
      await handleSelected({
        title: name || 'Uploaded photo',
        type: 'photo',
        extractResult: { success: true, text: ocr.text, pages: null },
        file_url: fileUrl,
        file_path: filePath,
      });
    } catch (err) {
      console.error('[DocumentAnalyzer] photo processing failed:', err);
      setProcessError(err?.message || 'Failed to process photo.');
    } finally {
      setProcessing(false);
      setProcessStep(null);
    }
  };

  const handleUpload = async () => {
    if (Platform.OS === 'web') {
      const file = await pickFileWeb('image/*,.pdf,.docx,.txt,.md');
      if (!file) return;
      await handleWebFile(file);
      return;
    }
    try {
      const DocumentPicker =
        (await import('expo-document-picker')).default || (await import('expo-document-picker'));
      const result = await DocumentPicker.getDocumentAsync({
        type: [
          'application/pdf',
          'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
          'text/plain',
          'text/markdown',
        ],
        copyToCacheDirectory: true,
        multiple: false,
      });
      if (result.canceled || !result.assets?.[0]) return;
      const asset = result.assets[0];
      await cleanupBeforeReplace();
      setFileName(asset.name || 'document');
      setFileDataUrl(null);
      // A previously taken photo must not linger as the preview.
      setImage(null);
      nativeFileRef.current = { uri: asset.uri, name: asset.name || 'document' };
      setProcessError(null);
      setSession(null);
      setProcessing(true);
      setProcessStep('Extracting text…');
      try {
        const extractResult = await extractFileTextNative(asset, { isDocument: true });
        await handleSelected({
          title: asset.name || 'Uploaded document',
          type: 'document',
          extractResult,
          file_url: null,
          file_path: null,
        });
      } catch (err) {
        setProcessError(err?.message || 'Failed to read document.');
      } finally {
        setProcessing(false);
        setProcessStep(null);
      }
    } catch (err) {
      showAlert('Error', 'Document picking is not available on this device.');
    }
  };

  const handleWebFile = async file => {
    await cleanupBeforeReplace();
    const name = file.name || 'document';
    const ext = (name.split('.').pop() || '').toLowerCase();
    const isImageFile =
      file.type?.startsWith('image/') || ['jpg', 'jpeg', 'png', 'webp'].includes(ext);

    setFileName(name);
    setFileDataUrl(null);
    setImage(null);
    setProcessError(null);
    setSession(null);
    setProcessing(true);
    setProcessStep(isImageFile ? 'Extracting text with OCR…' : 'Extracting text…');

    try {
      const dev = await isDevMode();
      if (isImageFile) {
        const dataUrl = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        setFileDataUrl(dataUrl);
        const extractResult = await extractFileTextWeb(file);
        await handleSelected({
          title: name,
          type: 'photo',
          extractResult,
          file_url: null,
          file_path: null,
        });
      } else {
        const extractResult = await extractFileTextWeb(file);
        if (extractResult.success && dev) {
          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = reject;
            reader.readAsDataURL(file);
          });
          fileDataUrlRef.current = dataUrl;
        }
        await handleSelected({
          title: name,
          type: 'document',
          extractResult,
          file_url: null,
          file_path: null,
        });
      }
    } catch (err) {
      console.error('[DocumentAnalyzer] file processing failed:', err);
      setProcessError(err?.message || 'Failed to process file.');
    } finally {
      setProcessing(false);
      setProcessStep(null);
    }
  };

  const cleanupBeforeReplace = async () => {
    if (session) {
      try {
        await deleteDocSession(session);
      } catch (err) {
        console.warn('[DocumentAnalyzer] cleanup failed:', err.message);
      }
    }
    setSession(null);
  };

  const askQuestion = async question => {
    const result = await answerDocumentQuestion(session, question);
    try {
      const { appendDocChat } = await import('../local/docSessionStore');
      const updated = await appendDocChat(session.id, [
        { role: 'user', content: question, time: new Date().toISOString() },
        {
          role: 'assistant',
          content: result.answer,
          time: new Date().toISOString(),
          sourceType: result.sourceType,
          sources: result.sources,
        },
      ]);
      if (updated) setSession(updated);
    } catch (err) {
      console.warn('[DocumentAnalyzer] chat persist failed:', err.message);
    }
    return result;
  };

  const saveToVault = async () => {
    if (!session || session.savedToVault) return;
    setSaving(true);
    try {
      const dev = await isDevMode();
      if (dev) {
        const savedItem = await addLocalEvidence({
          type: session.type === 'photo' ? 'photo' : 'document',
          file_url: image?.uri || fileDataUrlRef.current || '',
          file_path: '',
          extracted_text: session.text,
          ai_summary: session.text.slice(0, 1000),
          title: session.title,
          note: 'Document analyzed via Document Analyzer',
          captured_at: new Date().toISOString(),
          gps_location: null,
          source: 'upload',
        });
        // Mark saved so the button can't create duplicate vault entries.
        const { saveDocSession } = await import('../local/docSessionStore');
        const updated = await saveDocSession({
          ...session,
          savedToVault: true,
          vaultItemId: savedItem.id,
        });
        setSession(updated);
      } else {
        let fileUrl = session.file_url || '';
        let filePath = session.file_path || '';
        if (!fileUrl && Platform.OS === 'web' && fileDataUrlRef.current) {
          const blob = await (await fetch(fileDataUrlRef.current)).blob();
          const file = new File([blob], session.title, {
            type: session.type === 'photo' ? 'image/jpeg' : 'application/octet-stream',
          });
          const uploadResult = await uploadFileBlob('evidence-file', 'documents', file);
          if (!uploadResult.success) {
            showAlert('Upload Failed', uploadResult.error || 'Could not upload the document.');
            setSaving(false);
            return;
          }
          fileUrl = uploadResult.url;
          filePath = uploadResult.path;
        } else if (!fileUrl && Platform.OS !== 'web' && nativeFileRef.current?.uri) {
          // Native picked documents were never uploaded — do it now so the
          // vault item keeps the original file, not just extracted text.
          const FileSystem = (await import('expo-file-system')).default;
          const base64 = await FileSystem.readAsStringAsync(nativeFileRef.current.uri, {
            encoding: FileSystem.EncodingType.Base64,
          });
          const bytes = base64ToUint8Array(base64);
          const blob = new Blob([bytes], { type: mimeTypeFromName(nativeFileRef.current.name) });
          const uploadResult = await uploadFileBlob('evidence-file', 'documents', blob);
          if (!uploadResult.success) {
            showAlert('Upload Failed', uploadResult.error || 'Could not upload the document.');
            setSaving(false);
            return;
          }
          fileUrl = uploadResult.url;
          filePath = uploadResult.path;
        }
        const item = await addItem(COLLECTIONS.EVIDENCE, {
          type: session.type === 'photo' ? 'photo' : 'document',
          file_url: fileUrl,
          file_path: filePath,
          extracted_text: session.text,
          ai_summary: session.text.slice(0, 1000),
          note: 'Document analyzed via Document Analyzer',
          source: 'upload',
        });
        const { saveDocSession } = await import('../local/docSessionStore');
        const updated = await saveDocSession({
          ...session,
          savedToVault: true,
          vaultItemId: item.id,
          file_url: fileUrl,
          file_path: filePath,
        });
        setSession(updated);
      }
      showAlert('Saved', 'Document saved to Evidence Vault');
    } catch (err) {
      showAlert('Error', err.message || 'Failed to save to vault');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const keepVaultNote = session?.savedToVault
      ? '\n\nThis document was saved to your Evidence Vault — the saved copy stays there and can be deleted from the Vault screen.'
      : '';
    const confirmed = await confirmAsync(
      'Delete Document',
      'This removes the uploaded file, extracted text, knowledge base, embeddings and chat history. Continue?' + keepVaultNote,
      { confirmText: 'Delete', destructive: true }
    );
    if (confirmed) runDelete();
  };

  const runDelete = async () => {
    setDeleting(true);
    try {
      await deleteDocSession(session);
      resetAll();
    } catch (err) {
      showAlert('Error', err.message || 'Failed to delete document session');
    } finally {
      setDeleting(false);
    }
  };

  // "Start a new document": also clear any persisted session so a leftover
  // record (e.g. after a remount) can't shadow the next document.
  const handleStartNew = async () => {
    try {
      if (session) {
        await deleteDocSession(session);
      } else {
        const { getDocSession, clearDocSession } = await import('../local/docSessionStore');
        const stored = await getDocSession();
        if (stored) await deleteDocSession(stored);
        else await clearDocSession();
      }
    } catch (err) {
      console.warn('[DocumentAnalyzer] start-new cleanup failed:', err.message);
    }
    resetAll();
  };

  const hasContent = image || session || fileName;

  // ── Preview tile (image or file) ──
  const renderPreview = () => {
    if (image) {
      return (
        <View style={styles.previewSection}>
          <Image
            source={{ uri: image.uri }}
            style={styles.preview}
            resizeMode="contain"
            accessibilityLabel="Selected document image"
          />
        </View>
      );
    }
    if (fileDataUrl) {
      return (
        <View style={styles.previewSection}>
          <Image
            source={{ uri: fileDataUrl }}
            style={styles.preview}
            resizeMode="contain"
            accessibilityLabel="Selected document image"
          />
        </View>
      );
    }
    if (fileName) {
      return (
        <View style={styles.fileTile}>
          <Ionicons name="document-text-outline" size={34} color={ORANGE_2} />
          <Text style={styles.fileTileName} numberOfLines={2}>
            {fileName}
          </Text>
        </View>
      );
    }
    return null;
  };

  // ── Processing / error card ──
  const renderProcessCard = () => {
    if (!processing && !processError) return null;
    return (
      <View style={styles.processCard}>
        {processing ? (
          <>
            <ActivityIndicator size="small" color={ORANGE_2} />
            <Text style={styles.processText}>{processStep || 'Processing…'}</Text>
          </>
        ) : (
          <>
            <Ionicons name="alert-circle-outline" size={18} color={COLORS.red} />
            <Text style={styles.processErrorText}>{processError}</Text>
          </>
        )}
      </View>
    );
  };

  // ── Session info card ──
  const renderSessionCard = () => {
    if (!session) return null;
    return (
      <View style={styles.sessionCard}>
        <View style={styles.sessionHeader}>
          <Ionicons name="checkmark-circle" size={18} color={COLORS.green} />
          <Text style={styles.sessionTitle} numberOfLines={1}>
            {session.title}
          </Text>
        </View>
        <Text style={styles.sessionMeta}>
          {session.text?.length ? `${session.text.length.toLocaleString()} characters · ` : ''}
          {session.chunks?.length || 0} chunks · embeddings ready
        </Text>
        <PressableScale
          onPress={() => setShowText(v => !v)}
          style={styles.textToggle}
          accessibilityLabel={showText ? 'Hide extracted text' : 'Show extracted text'}
          accessibilityRole="button"
        >
          <Ionicons
            name={showText ? 'chevron-up-outline' : 'chevron-down-outline'}
            size={14}
            color={ORANGE_2}
          />
          <Text style={styles.textToggleText}>
            {showText ? 'Hide extracted text' : 'Show extracted text'}
          </Text>
        </PressableScale>
        {showText && (
          <Text style={styles.extractedText} selectable>
            {session.text?.slice(0, 6000)}
            {session.text?.length > 6000 ? '\n…' : ''}
          </Text>
        )}
      </View>
    );
  };

  // ── Action buttons ──
  const renderActions = () => (
    <View style={styles.actionStack}>
      <PressableScale
        onPress={saveToVault}
        disabled={saving || !!session?.savedToVault}
        style={[styles.btn, styles.btnPrimary, styles.actionBtn]}
        accessibilityLabel="Save to evidence vault"
        accessibilityHint="Saves analyzed document to evidence vault"
      >
        {saving ? (
          <ActivityIndicator color={COLORS.white} size="small" />
        ) : (
          <Ionicons name="shield-checkmark-outline" size={18} color={COLORS.white} />
        )}
        <View style={[styles.btnDivider, styles.btnDividerPrimary]} />
        <Text style={styles.btnPrimaryText}>
          {saving ? 'SAVING…' : session?.savedToVault ? 'SAVED TO VAULT ✓' : 'SAVE TO VAULT'}
        </Text>
      </PressableScale>
      <PressableScale
        onPress={handleDelete}
        disabled={deleting}
        style={[styles.btn, styles.btnDanger, styles.actionBtn]}
        accessibilityLabel="Delete document and temporary data"
        accessibilityHint="Permanently removes the file, extracted text, knowledge base and chat"
      >
        {deleting ? (
          <ActivityIndicator color={COLORS.red} size="small" />
        ) : (
          <Ionicons name="trash-outline" size={18} color={COLORS.red} />
        )}
        <View style={[styles.btnDivider, styles.btnDividerDanger]} />
        <Text style={styles.btnDangerText}>{deleting ? 'DELETING…' : 'DELETE / CLEAR'}</Text>
      </PressableScale>
      <PressableScale
        onPress={handleStartNew}
        style={styles.newDocLink}
        accessibilityLabel="Start a new document"
        accessibilityRole="button"
      >
        <Ionicons name="swap-horizontal-outline" size={16} color={ORANGE_2} />
        <Text style={styles.newDocLinkText}>Start a new document</Text>
      </PressableScale>
    </View>
  );

  // ── Welcome / Upload screen ──
  const renderPickSection = () => (
    <Animated.View
      style={[styles.pickSection, { opacity: fadeAnim, transform: [{ translateY: slideAnim }] }]}
    >
      <View style={styles.logoWrap}>
        <Image source={require('../../assets/yelp.jpg')} style={styles.logo} resizeMode="contain" />
      </View>

      <Text style={styles.pickTitle}>Welcome to Document Scanner</Text>
      <Text style={styles.pickDesc}>Upload a photo, PDF, or document to get started.</Text>

      <View style={styles.pickButtons}>
        <PressableScale
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            handleUpload();
          }}
          style={[styles.btn, styles.btnPrimary]}
          accessibilityLabel="Upload file"
          accessibilityRole="button"
          accessibilityHint="Opens file picker to upload a document, photo, PDF or TXT"
        >
          <UploadIcon color={COLORS.white} />
          <View style={[styles.btnDivider, styles.btnDividerPrimary]} />
          <Text style={styles.btnPrimaryText}>UPLOAD FILE</Text>
        </PressableScale>

        <PressableScale
          onPress={() => {
            Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
            pickImage(true);
          }}
          style={[styles.btn, styles.btnSecondary]}
          accessibilityLabel="Take photo"
          accessibilityHint="Opens camera to photograph a document"
        >
          <CameraIcon color={COLORS.textPrimary} />
          <View style={[styles.btnDivider, styles.btnDividerSecondary]} />
          <Text style={styles.btnSecondaryText}>TAKE PHOTO</Text>
        </PressableScale>
      </View>

      <View style={styles.infoCard}>
        <ShieldInfoIcon color={ORANGE_2} />
        <View style={styles.icDivider} />
        <Text style={styles.infoCardText}>
          Your document is processed securely and will remain confidential.
        </Text>
      </View>
    </Animated.View>
  );

  // ── Main work section (after document is loaded) ──
  const renderWorkSection = () => (
    <View style={styles.workSection}>
      {renderPreview()}
      {renderProcessCard()}
      {session && (
        <>
          {renderSessionCard()}
          <DocChat key={session.id} session={session} onAsk={askQuestion} disabled={processing} />
          {renderActions()}
        </>
      )}
    </View>
  );

  return (
    <View style={styles.container}>
      <BackgroundArt />

      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 48) }]}>
        <PressableScale
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <BackArrowIcon />
        </PressableScale>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Document Scanner
        </Text>
      </View>
      <View style={styles.divider} />

      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {!hasContent && !processing ? renderPickSection() : renderWorkSection()}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },

  /* ===== background image ===== */
  bgImage: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
    zIndex: 0,
    opacity: 0.55,
  },

  /* ===== header ===== */
  header: {
    position: 'relative',
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    paddingBottom: 18,
  },
  backBtn: {
    position: 'absolute',
    left: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(34, 25, 19, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 130, 50, 0.45)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glowOrange,
  },
  headerTitle: {
    fontWeight: '700',
    fontSize: 21,
    letterSpacing: 0.2,
    color: COLORS.textPrimary,
  },
  divider: {
    position: 'relative',
    zIndex: 2,
    height: 1.5,
    marginHorizontal: 0,
    marginBottom: 0,
    backgroundColor: 'rgba(255, 130, 40, 0.75)',
    shadowColor: ORANGE_2,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.35,
    shadowRadius: 10,
    elevation: 4,
  },

  /* ===== main content ===== */
  scroll: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingTop: 48,
    paddingBottom: 40,
    paddingHorizontal: 20,
    alignItems: 'center',
  },

  /* ===== empty state / pick section ===== */
  pickSection: {
    alignItems: 'center',
    paddingTop: 20,
    width: '100%',
    maxWidth: 480,
  },
  logoWrap: {
    marginBottom: 24,
  },
  logo: {
    width: 140,
    height: 140,
    borderRadius: 24,
  },
  pickTitle: {
    fontWeight: '700',
    fontSize: 27,
    color: COLORS.textPrimary,
    textAlign: 'center',
    marginBottom: 12,
  },
  pickDesc: {
    fontSize: 14.5,
    lineHeight: 22,
    color: COLORS.textSecondary,
    textAlign: 'center',
    maxWidth: 340,
    marginBottom: 32,
  },

  /* ===== buttons ===== */
  pickButtons: {
    width: '100%',
    gap: 12,
    marginBottom: 28,
  },
  btn: {
    width: '100%',
    height: 56,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  btnDivider: {
    width: 1.5,
    height: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  btnPrimary: {
    backgroundColor: ORANGE_1,
    ...SHADOWS.glowOrange,
  },
  btnPrimaryText: {
    color: '#fff8f2',
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.4,
  },
  btnDividerPrimary: {
    backgroundColor: 'rgba(255, 255, 255, 0.4)',
  },
  btnSecondary: {
    backgroundColor: '#161210',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.09)',
  },
  btnSecondaryText: {
    color: COLORS.textPrimary,
    fontWeight: '700',
    fontSize: 15,
    letterSpacing: 0.4,
  },
  btnDividerSecondary: {
    backgroundColor: 'rgba(255, 255, 255, 0.25)',
  },
  btnDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  btnDangerText: {
    color: COLORS.red,
    fontWeight: '700',
    fontSize: 14,
    letterSpacing: 0.3,
  },
  btnDividerDanger: {
    backgroundColor: 'rgba(239, 68, 68, 0.35)',
  },

  /* ===== info card ===== */
  infoCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 14,
    backgroundColor: '#120e0c',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 16,
    padding: 16,
  },
  icDivider: {
    width: 1.5,
    alignSelf: 'stretch',
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
  },
  infoCardText: {
    flex: 1,
    fontSize: 12.5,
    lineHeight: 18,
    color: COLORS.textSecondary,
  },

  /* ===== work section (mobile) ===== */
  workSection: {
    width: '100%',
    maxWidth: 480,
  },
  previewSection: {
    width: '100%',
    paddingTop: 8,
    alignItems: 'center',
  },
  preview: {
    width: '100%',
    maxWidth: 480,
    height: 280,
    backgroundColor: COLORS.surfaceLighter,
    borderRadius: RADIUS.lg,
    overflow: 'hidden',
  },
  fileTile: {
    width: '100%',
    height: 110,
    borderRadius: RADIUS.lg,
    backgroundColor: 'rgba(255, 138, 77, 0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255, 138, 77, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 8,
    padding: 12,
  },
  fileTileName: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    textAlign: 'center',
  },

  processCard: {
    width: '100%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 14,
    padding: 14,
    backgroundColor: '#120e0c',
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: 'rgba(255, 138, 77, 0.25)',
  },
  processText: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 13.5,
  },
  processErrorText: {
    flex: 1,
    color: COLORS.redDark,
    fontSize: 13,
    fontWeight: '500',
  },

  sessionCard: {
    width: '100%',
    marginTop: 16,
    backgroundColor: '#120e0c',
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(255, 138, 77, 0.25)',
    padding: 16,
  },
  sessionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sessionTitle: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '700',
  },
  sessionMeta: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 4,
  },
  textToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 10,
    alignSelf: 'flex-start',
  },
  textToggleText: {
    color: ORANGE_2,
    fontSize: 12.5,
    fontWeight: '600',
  },
  extractedText: {
    marginTop: 10,
    color: '#c9c6c2',
    fontSize: 12.5,
    lineHeight: 19,
    maxHeight: 260,
  },

  /* ===== actions ===== */
  actionStack: {
    width: '100%',
    gap: 10,
    marginTop: 16,
  },
  actionBtn: {
    height: 52,
  },
  newDocLink: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    paddingVertical: 10,
  },
  newDocLinkText: {
    color: ORANGE_2,
    fontSize: 14,
    fontWeight: '600',
  },
});
