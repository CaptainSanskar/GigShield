import React, { useState, useCallback, useRef } from 'react';
import { View, Text, StyleSheet, ScrollView, ActivityIndicator, Image } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS } from '../constants/theme';
import { detectPolicyChange, buildAdvisorQuestion, formatChangeBrief } from '../policy/policyRadar';
import { PLATFORM_META, POLICY_DOCS, getSeededPairs } from '../data/policyRadarSeed';
import {
  seedDocsIfEmpty,
  getAlerts,
  addAlert,
  dismissAlert,
  getLatestTwoVersions,
} from '../local/policyRadarStore';
import PressableScale from '../components/ui/PressableScale';
import GradientButton from '../components/ui/GradientButton';
import DisclaimerBanner from '../components/ui/DisclaimerBanner';

const COL = {
  bg: '#090909',
  surface: '#131313',
  surface2: '#1a1a1a',
  border: 'rgba(255,255,255,0.08)',
  accent: '#22d3ee',
  textPrimary: '#f5f5f5',
  textSecondary: '#8f8f95',
  green: '#2fd66b',
  red: '#ff4d5e',
  orange: '#ff7a1a',
};

const SEVERITY_COLORS = {
  low: COL.green,
  medium: COL.orange,
  high: COL.red,
};

const SEVERITY_LABELS = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
};

const CATEGORY_META = {
  pay: { label: 'Pay', icon: 'cash-outline', color: '#F59E0B' },
  cancellation: { label: 'Cancellation', icon: 'close-circle-outline', color: '#F97316' },
  deactivation: { label: 'Deactivation', icon: 'ban-outline', color: '#EF4444' },
  safety: { label: 'Safety', icon: 'shield-outline', color: '#3B82F6' },
  arbitration: { label: 'Arbitration', icon: 'scale-outline', color: '#8B5CF6' },
  other: { label: 'Other', icon: 'document-text-outline', color: '#8f8f95' },
};

const PLATFORMS = ['Swiggy', 'Zomato', 'Uber'];

function formatDate(iso) {
  try {
    return new Date(iso).toLocaleDateString('en-IN', {
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  } catch {
    return '';
  }
}

export default function PolicyRadarScreen({ navigation }) {
  const [selectedPlatform, setSelectedPlatform] = useState('Zomato');
  const [alerts, setAlerts] = useState([]);
  const [busy, setBusy] = useState(false);
  const [busyStep, setBusyStep] = useState(null);
  const [statusMessage, setStatusMessage] = useState(null);
  const [statusType, setStatusType] = useState(null); // 'ok' | 'changes' | 'error'
  const insets = useSafeAreaInsets();
  const busyRef = useRef(false);

  // Seed docs on first open; refresh alerts on every visit.
  useFocusEffect(
    useCallback(() => {
      (async () => {
        await seedDocsIfEmpty(POLICY_DOCS);
        setAlerts(await getAlerts());
      })();
    }, [])
  );

  const selectPlatform = useCallback(name => {
    setSelectedPlatform(name);
    setStatusMessage(null);
    setStatusType(null);
  }, []);

  const handleCheck = useCallback(async () => {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setStatusMessage(null);
    setStatusType(null);

    try {
      // Get the seeded v1 → v2 pair for the selected platform
      const pairs = getSeededPairs();
      const pair = pairs.find(p => p.platform === selectedPlatform);
      if (!pair) {
        throw new Error(`No seeded documents found for ${selectedPlatform}.`);
      }

      setBusyStep(`Diffing ${pair.doc_name}…`);

      // Oldest vs newest stored version for this platform + document
      const versions = await getLatestTwoVersions(selectedPlatform, pair.doc_name);
      if (!versions || versions.length < 2) {
        throw new Error('Seeded document pair not found.');
      }
      const [oldDoc, newDoc] = versions;

      setBusyStep('AI classifying change…');

      const record = await detectPolicyChange(
        oldDoc.text,
        newDoc.text,
        selectedPlatform,
        pair.doc_name
      );

      if (!record) {
        setStatusMessage('Checked — no changes detected.');
        setStatusType('ok');
      } else if (record.worker_relevant === false) {
        setStatusMessage(`A change was found, but it doesn't affect you. ${record.summary}`);
        setStatusType('ok');
      } else {
        // Add to store (dedupe-safe) and to local state
        record.id = `alert_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
        const updated = await addAlert(record);
        setAlerts(updated);
        setStatusMessage('1 policy change found — details below.');
        setStatusType('changes');
      }
    } catch (err) {
      console.error('[PolicyRadar] check failed:', err);
      setStatusMessage(err.message || 'The check failed. Please try again.');
      setStatusType('error');
    } finally {
      busyRef.current = false;
      setBusy(false);
      setBusyStep(null);
    }
  }, [selectedPlatform]);

  const handleDismiss = useCallback(async id => {
    setAlerts(await dismissAlert(id));
  }, []);

  const handleAskAdvisor = useCallback(
    record => {
      const question = buildAdvisorQuestion(record);
      navigation.navigate('Chat', { preloadedMessage: question });
    },
    [navigation]
  );

  const handleGenerateLetter = useCallback(
    record => {
      navigation.navigate('LetterGenerator', {
        documentAnalysis: formatChangeBrief(record),
        linkedPlatform: record.platform,
      });
    },
    [navigation]
  );

  const platformMeta = PLATFORM_META[selectedPlatform] || {};
  const platformColor = platformMeta.color || COL.accent;

  // ── Sub-renders ────────────────────────────────────────────────────────

  const renderHeader = () => (
    <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 48) }]}>
      <PressableScale
        style={styles.backBtn}
        onPress={() => navigation.goBack()}
        accessibilityLabel="Go back"
        accessibilityRole="button"
      >
        <Ionicons name="chevron-back" size={22} color={COL.accent} />
      </PressableScale>
      <View style={styles.headerTitles}>
        <Text style={styles.headerTitle}>Policy Radar</Text>
        <Text style={styles.headerSub}>We watch the rules — so changes never surprise you</Text>
      </View>
    </View>
  );

  const renderPlatformChips = () => (
    <View style={styles.chipRow} accessibilityLabel="Platform selector">
      {PLATFORMS.map(name => {
        const isActive = name === selectedPlatform;
        const count = alerts.filter(a => a.platform === name).length;
        const color = PLATFORM_META[name]?.color || COL.accent;
        return (
          <PressableScale
            key={name}
            style={[styles.chip, isActive && styles.chipActive, isActive && { borderColor: color }]}
            onPress={() => selectPlatform(name)}
            accessibilityLabel={`${name}${count ? `, ${count} alerts` : ''}`}
            accessibilityRole="button"
            accessibilityState={{ selected: isActive }}
          >
            <View style={[styles.chipDot, { backgroundColor: color }]} />
            <Text style={[styles.chipText, isActive && styles.chipTextActive]}>{name}</Text>
            {count > 0 && (
              <View style={[styles.chipBadge, { backgroundColor: color }]}>
                <Text style={styles.chipBadgeText}>{count}</Text>
              </View>
            )}
          </PressableScale>
        );
      })}
    </View>
  );

  const renderCheckButton = () => {
    if (busy) {
      return (
        <View style={styles.busyCard}>
          <ActivityIndicator size="small" color={COL.accent} />
          <Text style={styles.busyText}>{busyStep || 'Working…'}</Text>
        </View>
      );
    }
    return (
      <GradientButton
        title="Check for policy updates"
        onPress={handleCheck}
        variant="primary"
        size="md"
        icon={<Ionicons name="scan-outline" size={16} color={COLORS.white} />}
        style={styles.checkBtn}
        accessibilityLabel={`Check ${selectedPlatform} for policy updates`}
      />
    );
  };

  const renderStatus = () => {
    if (!statusMessage) return null;
    const isError = statusType === 'error';
    const isChanges = statusType === 'changes';
    const color = isError ? COL.red : isChanges ? COL.orange : COL.green;
    const icon = isError
      ? 'alert-circle-outline'
      : isChanges
        ? 'alert-circle-outline'
        : 'checkmark-circle-outline';
    return (
      <View style={[styles.statusCard, isError && styles.statusCardError]}>
        <Ionicons name={icon} size={18} color={color} />
        <Text style={[styles.statusText, { color }]}>{statusMessage}</Text>
      </View>
    );
  };

  const renderAlertCard = record => {
    const catMeta = CATEGORY_META[record.category] || CATEGORY_META.other;
    const severityColor = SEVERITY_COLORS[record.severity] || COL.textSecondary;
    const severityLabel = SEVERITY_LABELS[record.severity] || record.severity;

    return (
      <View key={record.id} style={styles.alertCard}>
        <View style={[styles.alertBar, { backgroundColor: platformColor }]} />
        <View style={styles.alertBody}>
          <View style={styles.alertTop}>
            <Text style={styles.alertPlatform}>{record.platform}</Text>
            <Text style={styles.alertDocName}>{record.doc_name}</Text>
            <View
              style={[
                styles.severityBadge,
                { backgroundColor: `${severityColor}22`, borderColor: `${severityColor}55` },
              ]}
            >
              <View style={[styles.severityDot, { backgroundColor: severityColor }]} />
              <Text style={[styles.severityBadgeText, { color: severityColor }]}>
                {severityLabel}
              </Text>
            </View>
            <View
              style={[
                styles.catBadge,
                { backgroundColor: `${catMeta.color}22`, borderColor: `${catMeta.color}55` },
              ]}
            >
              <Ionicons name={catMeta.icon} size={11} color={catMeta.color} />
              <Text style={[styles.catBadgeText, { color: catMeta.color }]}>{catMeta.label}</Text>
            </View>
            <Text style={styles.alertDate}>{formatDate(record.detected_at)}</Text>
          </View>

          <Text style={styles.alertSummary}>{record.summary}</Text>

          {record.suggested_action ? (
            <Text style={styles.alertAction}>
              <Text style={styles.alertActionLabel}>Suggested: </Text>
              {record.suggested_action}
            </Text>
          ) : null}

          <View style={styles.alertActions}>
            <GradientButton
              title="Ask AI Advisor"
              onPress={() => handleAskAdvisor(record)}
              variant="primary"
              size="sm"
              icon={<Ionicons name="chatbubble-outline" size={14} color={COLORS.white} />}
              style={styles.advisorBtn}
              accessibilityLabel={`Ask AI Advisor about this ${record.platform} change`}
            />
            <PressableScale
              style={styles.letterLink}
              onPress={() => handleGenerateLetter(record)}
              accessibilityLabel="Generate a letter about this change"
              accessibilityRole="button"
            >
              <Ionicons name="document-text-outline" size={14} color={COL.accent} />
              <Text style={styles.letterLinkText}>Generate Letter</Text>
            </PressableScale>
            <PressableScale
              style={styles.dismissBtn}
              onPress={() => handleDismiss(record.id)}
              accessibilityLabel="Dismiss this alert"
              accessibilityRole="button"
            >
              <Ionicons name="close-circle-outline" size={15} color={COL.textSecondary} />
              <Text style={styles.dismissText}>Dismiss</Text>
            </PressableScale>
          </View>
        </View>
      </View>
    );
  };

  const renderAlerts = () => {
    const visible = alerts.filter(a => a.platform === selectedPlatform);
    return (
      <View>
        <Text style={styles.sectionTitle}>
          {visible.length > 0 ? `${selectedPlatform} Alerts` : `Watching ${selectedPlatform}`}
        </Text>
        {visible.length === 0 ? (
          <View style={styles.emptyCard}>
            <Image source={require('../../assets/radar.png')} style={{ width: 55, height: 55 }} resizeMode="contain" />
            <Text style={styles.emptyTitle}>No changes detected yet</Text>
            <Text style={styles.emptyText}>
              Tap "Check for policy updates" above to compare the latest policy versions.
            </Text>
          </View>
        ) : (
          visible.map(renderAlertCard)
        )}
      </View>
    );
  };

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[styles.scrollContent, { paddingBottom: 60 }]}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
      >
        {renderHeader()}
        {renderPlatformChips()}
        {renderCheckButton()}
        {renderStatus()}
        {renderAlerts()}
        <DisclaimerBanner />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: COL.bg },
  scroll: { flex: 1 },
  scrollContent: { paddingHorizontal: 20 },

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingBottom: 14,
    paddingHorizontal: 4,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COL.surface,
    borderWidth: 1.5,
    borderColor: 'rgba(34,211,238,0.35)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitles: { flex: 1 },
  headerTitle: { fontSize: 24, fontWeight: '800', color: COL.textPrimary, letterSpacing: -0.4 },
  headerSub: { fontSize: 11.5, color: COL.textSecondary, marginTop: 2 },

  chipRow: { flexDirection: 'row', gap: 8, marginBottom: 16 },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 13,
    paddingVertical: 9,
    borderRadius: 16,
    backgroundColor: COL.surface,
    borderWidth: 1.5,
    borderColor: COL.border,
  },
  chipActive: { backgroundColor: COL.surface2 },
  chipDot: { width: 8, height: 8, borderRadius: 4 },
  chipText: { color: COL.textSecondary, fontSize: 13, fontWeight: '600' },
  chipTextActive: { color: COL.textPrimary },
  chipBadge: {
    minWidth: 17,
    height: 17,
    borderRadius: 9,
    paddingHorizontal: 4,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chipBadgeText: { color: '#fff', fontSize: 10, fontWeight: '800' },

  checkBtn: { marginBottom: 14 },

  busyCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    backgroundColor: COL.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: 'rgba(34,211,238,0.3)',
    paddingVertical: 14,
    marginBottom: 14,
  },
  busyText: { color: COL.accent, fontSize: 13, fontWeight: '600' },

  statusCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
    backgroundColor: COL.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COL.border,
    padding: 13,
    marginBottom: 14,
  },
  statusCardError: { flexDirection: 'column', gap: 6 },
  statusText: { flex: 1, fontSize: 12.5, lineHeight: 18, fontWeight: '600' },

  sectionTitle: {
    color: COL.textPrimary,
    fontSize: 17,
    fontWeight: '800',
    letterSpacing: -0.3,
    marginBottom: 12,
    marginTop: 6,
  },

  emptyCard: {
    alignItems: 'center',
    backgroundColor: COL.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COL.border,
    padding: 24,
    gap: 10,
    marginBottom: 12,
  },
  emptyTitle: { color: COL.textPrimary, fontSize: 16, fontWeight: '700' },
  emptyText: { color: COL.textSecondary, fontSize: 12.5, lineHeight: 19, textAlign: 'center' },

  alertCard: {
    flexDirection: 'row',
    borderRadius: RADIUS.lg,
    backgroundColor: COL.surface,
    borderWidth: 1,
    borderColor: COL.border,
    marginBottom: 14,
    overflow: 'hidden',
    ...SHADOWS.sm,
  },
  alertBar: { width: 4 },
  alertBody: { flex: 1, padding: 13 },
  alertTop: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 7,
    flexWrap: 'wrap',
  },
  alertPlatform: { color: COL.textPrimary, fontSize: 12.5, fontWeight: '800' },
  alertDocName: { color: COL.textSecondary, fontSize: 11.5, fontWeight: '600' },
  severityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  severityDot: { width: 6, height: 6, borderRadius: 3 },
  severityBadgeText: { fontSize: 9.5, fontWeight: '700', letterSpacing: 0.3 },
  catBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 2.5,
    borderRadius: 9,
    borderWidth: 1,
  },
  catBadgeText: { fontSize: 9.5, fontWeight: '700', letterSpacing: 0.3 },
  alertDate: { color: COL.textSecondary, fontSize: 10.5, marginLeft: 'auto' },
  alertSummary: { color: COL.textPrimary, fontSize: 13, lineHeight: 19, marginBottom: 6 },
  alertAction: { color: COL.textSecondary, fontSize: 12, lineHeight: 18, marginBottom: 10 },
  alertActionLabel: { color: COL.accent, fontWeight: '700' },

  alertActions: { flexDirection: 'row', alignItems: 'center', gap: 10, flexWrap: 'wrap' },
  advisorBtn: {},
  letterLink: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 4,
  },
  letterLinkText: { color: COL.accent, fontSize: 12, fontWeight: '600' },
  dismissBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingVertical: 12,
    paddingHorizontal: 6,
  },
  dismissText: { color: COL.textSecondary, fontSize: 12, fontWeight: '600' },
});
