import React, { useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ScrollView,
  Switch,
  Linking,
  TextInput,
  Image,
  ActivityIndicator,
} from 'react-native';
import Svg, { Path, Circle, Line } from 'react-native-svg';
import { useSettings } from '../context/SettingsContext';
import { useThemeColors } from '../context/ThemeColorsContext';
import { COLORS } from '../constants/colors';
import { RADIUS, SHADOWS } from '../constants/theme';
import PressableScale from '../components/ui/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { deleteAllAppData, resetSettings } from '../local/settingsStore';
import { signOut } from '../services/auth';
import { showAlert } from '../utils/alert';


const ORANGE = '#ff7a1f';
const ORANGE_LIGHT = '#ff9a45';
const RED = '#ff5c42';
const TEXT_WHITE = '#f5f3f0';
const TEXT_GRAY = '#8f8981';
const TEXT_GRAY_DIM = '#75706a';
const CARD_BG = '#141210';
const ICON_BG = '#1c1815';
const DIVIDER_COLOR = 'rgba(255, 255, 255, 0.07)';

function ChevronIcon() {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="M9 6l6 6-6 6" stroke="#c7c2ba" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function BellIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M6 17v-5a6 6 0 0 1 12 0v5l1.5 2h-15L6 17z" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M10 21a2 2 0 0 0 4 0" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function InfoCircleIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="12" r="9" stroke={color} strokeWidth={1.7} />
      <Line x1="12" y1="11" x2="12" y2="16.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Circle cx="12" cy="7.6" r="1.1" fill={color} />
    </Svg>
  );
}

function DocIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M7 3h7l4 4v14a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M14 3v4h4" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Line x1="9" y1="13" x2="15" y2="13" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
      <Line x1="9" y1="17" x2="15" y2="17" stroke={color} strokeWidth={1.6} strokeLinecap="round" />
    </Svg>
  );
}

function MailIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M3.5 6.5h17a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1h-17a1 1 0 0 1-1-1v-9a1 1 0 0 1 1-1z" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
      <Path d="M3 7l9 6.5L21 7" stroke={color} strokeWidth={1.6} strokeLinejoin="round" />
    </Svg>
  );
}

function UserIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Circle cx="12" cy="8" r="3.4" stroke={color} strokeWidth={1.7} />
      <Path d="M5 20c0-3.9 3.1-6.5 7-6.5s7 2.6 7 6.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function RefreshIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M20 12a8 8 0 1 1-2.5-5.8" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M20 4v4.5h-4.5" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function TrashIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M5 7h14" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
      <Path d="M9 7V5a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
      <Path d="M7 7l1 13a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1l1-13" stroke={color} strokeWidth={1.7} strokeLinejoin="round" />
      <Line x1="10" y1="11" x2="10" y2="17" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
      <Line x1="14" y1="11" x2="14" y2="17" stroke={color} strokeWidth={1.5} strokeLinecap="round" />
    </Svg>
  );
}

function ShieldCheckIcon({ color }) {
  return (
    <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
      <Path d="M12 3 5 6v5c0 5 3 8.5 7 10 4-1.5 7-5 7-10V6l-7-3z" stroke={color} strokeWidth={1.5} strokeLinejoin="round" />
      <Path d="M9 12.2l2 2 4-4.4" stroke={color} strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

function LogOutIcon({ color }) {
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Path d="M9 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M16 17l4-4-4-4" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Path d="M20 12H9" stroke={color} strokeWidth={1.7} strokeLinecap="round" />
    </Svg>
  );
}

function SectionLabel({ icon, label }) {
  return (
    <View style={styles.sectionLabel}>
      <View style={styles.labelIcon}>
        {icon}
      </View>
      <Text style={styles.sectionLabelText}>{label}</Text>
    </View>
  );
}

function Row({ icon, title, subtitle, onPress, right, titleColor, red }) {
  return (
    <PressableScale style={styles.row} onPress={onPress}>
      <View style={styles.rowIcon}>
        {icon}
      </View>
      <View style={styles.rowText}>
        <Text style={[styles.rowTitle, red && styles.rowTitleRed]}>{title}</Text>
        {subtitle && <Text style={styles.rowSub}>{subtitle}</Text>}
      </View>
      {right}
    </PressableScale>
  );
}

export default function SettingsScreen({ navigation }) {
  const { settings, updateSettings, theme: resolvedTheme } = useSettings();
  const { colors, isDark } = useThemeColors();
  const insets = useSafeAreaInsets();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showResetConfirm, setShowResetConfirm] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [deleteConfirmationText, setDeleteConfirmationText] = useState('');
  const [indexing, setIndexing] = useState(false);
  const [indexResult, setIndexResult] = useState(null);

  const IS_DEV = __DEV__;

  const handleReindex = () => {
    setIndexResult({ ok: true, message: 'Run "npm run policy:index" in your terminal to rebuild the policy index.' });
  };

  const handleThemeChange = (themeValue) => {
    updateSettings({ theme: themeValue });
  };

  const handleSettingToggle = async (key, value) => {
    await updateSettings({ [key]: value });
  };

  const handleResetSettings = async () => {
    setShowResetConfirm(false);
    try {
      await resetSettings();
      showAlert('Settings Reset', 'All settings have been restored to defaults.');
    } catch (error) {
      showAlert('Error', 'Failed to reset settings. Please try again.');
    }
  };

  const handleLogout = async () => {
    setShowLogoutConfirm(false);
    try {
      await signOut();
    } catch (error) {
      showAlert('Error', 'Failed to log out. Please try again.');
    }
  };

  const handleDeleteAllData = async () => {
    setShowDeleteConfirm(false);
    setDeleteConfirmationText('');
    try {
      await deleteAllAppData();
      // Sign out so the session doesn't recreate data on the next launch;
      // App.js's auth listener drops the stack back to Login.
      await signOut();
      showAlert(
        'Data Deleted',
        'All app data has been permanently deleted. The app will now reset.'
      );
    } catch (error) {
      showAlert('Error', 'Failed to delete data. Please try again.');
    }
  };

  const Toggle = ({ value, onValueChange }) => (
    <View style={styles.toggleWrap}>
      <Switch
        value={value}
        onValueChange={onValueChange}
        trackColor={{ false: '#2a2018', true: '#3a2712' }}
        thumbColor={value ? ORANGE : '#4a3a2a'}
        ios_backgroundColor="#2a2018"
        accessibilityLabel="Toggle switch"
      />
    </View>
  );

  return (
    <View style={styles.container}>
      <Image
        source={require('../../assets/glowgb.jpg')}
        style={styles.bgImage}
        resizeMode="cover"
        pointerEvents="none"
      />

      <Image
        source={require('../../assets/k2.png')}
        style={styles.logo}
        resizeMode="contain"
        pointerEvents="none"
      />

      <View style={[styles.header, { paddingTop: Math.max(insets.top + 8, 48) }]}>
        <PressableScale
          style={styles.backBtn}
          onPress={() => navigation.goBack()}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Svg width={19} height={19} viewBox="0 0 24 24" fill="none">
            <Path d="M15 18l-6-6 6-6" stroke={ORANGE} strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
        </PressableScale>
      </View>

      <Text style={styles.pageTitle}>Settings</Text>
      <Text style={styles.pageSubtitle}>Manage your preferences</Text>

      <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {/* ABOUT */}
        <View style={styles.section}>
          <SectionLabel
            icon={<InfoCircleIcon color={ORANGE} />}
            label="About"
          />
          <View style={styles.card}>
            <Row
              icon={<DocIcon color={ORANGE} />}
              title="Privacy Policy"
              onPress={() => Linking.openURL('https://gigshield.app/privacy')}
              right={<ChevronIcon />}
            />
            <Row
              icon={<DocIcon color={ORANGE} />}
              title="Terms of Service"
              onPress={() => Linking.openURL('https://gigshield.app/terms')}
              right={<ChevronIcon />}
            />
            <Row
              icon={<MailIcon color={ORANGE} />}
              title="Contact Support"
              onPress={() => Linking.openURL('mailto:support@gigshield.app')}
              right={<ChevronIcon />}
            />
            <Row
              icon={<InfoCircleIcon color={ORANGE} />}
              title="App Version"
              onPress={() => showAlert('Version', 'GigShield v1.0.0\nBuild 100\n\nMade for Gig Workers')}
              right={
                <View style={styles.rowAuxWrap}>
                  <Text style={styles.rowAux}>1.0.0 (100)</Text>
                  <ChevronIcon />
                </View>
              }
            />
          </View>
        </View>

        {/* ACCOUNT */}
        <View style={styles.section}>
          <SectionLabel
            icon={<UserIcon color={ORANGE} />}
            label="Account"
          />
          <View style={styles.card}>
            <Row
              icon={<LogOutIcon color={RED} />}
              title="Log Out"
              subtitle="Sign out of your account"
              onPress={() => setShowLogoutConfirm(true)}
              right={<ChevronIcon />}
              red
            />
            <Row
              icon={<RefreshIcon color={ORANGE} />}
              title="Reset Settings"
              subtitle="Restore settings to their defaults"
              onPress={() => setShowResetConfirm(true)}
              right={<ChevronIcon />}
            />
            <Row
              icon={<TrashIcon color={RED} />}
              title="Delete All Data"
              subtitle="Permanently delete all evidence, timelines, letters, and contacts"
              onPress={() => setShowDeleteConfirm(true)}
              right={<ChevronIcon />}
              red
              redIcon
            />
          </View>
        </View>

        {/* DEVELOPER */}
        {IS_DEV && (
          <View style={styles.section}>
            <SectionLabel
              icon={<RefreshIcon color={ORANGE} />}
              label="Developer"
            />
            <View style={styles.card}>
              <PressableScale
                style={styles.reindexBtn}
                onPress={handleReindex}
                disabled={indexing}
              >
                {indexing ? (
                  <ActivityIndicator color={ORANGE} size="small" />
                ) : (
                  <RefreshIcon color={ORANGE} />
                )}
                <Text style={styles.reindexBtnText}>
                  {indexing ? 'Re-indexing…' : 'Re-index Knowledge Base'}
                </Text>
              </PressableScale>
              {indexResult && (
                <Text style={[styles.reindexResult, indexResult.ok ? styles.reindexSuccess : styles.reindexError]}>
                  {indexResult.message}
                </Text>
              )}
            </View>
          </View>
        )}

        {/* FOOTER */}
        <View style={styles.footer}>
          <View style={styles.footerIcon}>
            <ShieldCheckIcon color={ORANGE} />
          </View>
          <Text style={styles.footerText}>
            Your data is private and secure.{'\n'}We never share your information with anyone.
          </Text>
        </View>
      </ScrollView>

      {/* RESET MODAL */}
      {showResetConfirm && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Reset Settings?</Text>
            <Text style={styles.modalText}>
              This will restore all settings to their default values. This action cannot be undone.
            </Text>
            <View style={styles.modalActions}>
              <PressableScale style={styles.modalBtnCancel} onPress={() => setShowResetConfirm(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </PressableScale>
              <PressableScale style={styles.modalBtnDanger} onPress={handleResetSettings}>
                <Text style={styles.modalBtnDangerText}>Reset</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      )}

      {/* DELETE MODAL */}
      {showDeleteConfirm && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Delete All Data?</Text>
            <Text style={styles.modalText}>
              This will permanently delete ALL your data including:
              {'\n'}- Evidence (photos, documents, recordings)
              {'\n'}- Case timelines and notes
              {'\n'}- Generated letters and reports
              {'\n'}- Emergency contacts
              {'\n'}- App preferences and settings
            </Text>
            <Text style={styles.modalWarning}>Type "DELETE" to confirm:</Text>
            <TextInput
              style={styles.confirmInput}
              value={deleteConfirmationText}
              onChangeText={setDeleteConfirmationText}
              placeholder="DELETE"
              placeholderTextColor={TEXT_GRAY_DIM}
              autoCapitalize="characters"
              maxLength={6}
            />
            <View style={styles.modalActions}>
              <PressableScale style={styles.modalBtnCancel} onPress={() => { setShowDeleteConfirm(false); setDeleteConfirmationText(''); }}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </PressableScale>
              <PressableScale
                style={[styles.modalBtnDanger, deleteConfirmationText !== 'DELETE' && styles.modalBtnDisabled]}
                onPress={deleteConfirmationText === 'DELETE' ? handleDeleteAllData : undefined}
              >
                <Text style={styles.modalBtnDangerText}>Delete Everything</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      )}

      {/* LOGOUT MODAL */}
      {showLogoutConfirm && (
        <View style={styles.modalOverlay}>
          <View style={styles.modal}>
            <Text style={styles.modalTitle}>Log Out?</Text>
            <Text style={styles.modalText}>
              Are you sure you want to log out? You can sign back in at any time.
            </Text>
            <View style={styles.modalActions}>
              <PressableScale style={styles.modalBtnCancel} onPress={() => setShowLogoutConfirm(false)}>
                <Text style={styles.modalBtnCancelText}>Cancel</Text>
              </PressableScale>
              <PressableScale style={styles.modalBtnDanger} onPress={handleLogout}>
                <Text style={styles.modalBtnDangerText}>Log Out</Text>
              </PressableScale>
            </View>
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#040403',
  },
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
  logo: {
    position: 'absolute',
    top: 60,
    right: 20,
    width: 180,
    height: 180,
    zIndex: 1,
    opacity: 0.7,
  },

  /* ===== header ===== */
  header: {
    zIndex: 2,
    paddingHorizontal: 24,
    paddingBottom: 8,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(33, 23, 17, 0.85)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 130, 50, 0.4)',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glowOrangeSubtle,
  },
  pageTitle: {
    fontWeight: '800',
    fontSize: 34,
    color: TEXT_WHITE,
    letterSpacing: 0.2,
    paddingHorizontal: 24,
    zIndex: 2,
  },
  pageSubtitle: {
    fontSize: 15,
    color: TEXT_GRAY,
    marginTop: 6,
    marginBottom: 34,
    paddingHorizontal: 24,
    zIndex: 2,
  },

  /* ===== scroll ===== */
  scrollView: {
    flex: 1,
    zIndex: 2,
  },
  scrollContent: {
    paddingHorizontal: 24,
    paddingBottom: 40,
  },

  /* ===== sections ===== */
  section: {
    marginBottom: 26,
  },
  sectionLabel: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 12,
  },
  labelIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.4,
    borderColor: 'rgba(255, 140, 50, 0.55)',
    backgroundColor: 'rgba(255, 130, 40, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabelText: {
    fontSize: 12,
    fontWeight: '600',
    letterSpacing: 1.6,
    color: TEXT_GRAY,
    textTransform: 'uppercase',
  },

  /* ===== card ===== */
  card: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.055)',
    borderRadius: 20,
    overflow: 'hidden',
  },

  /* ===== row ===== */
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: DIVIDER_COLOR,
  },
  rowIcon: {
    width: 42,
    height: 42,
    borderRadius: 13,
    backgroundColor: ICON_BG,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  rowText: {
    flex: 1,
    minWidth: 0,
  },
  rowTitle: {
    fontSize: 15.5,
    fontWeight: '600',
    color: TEXT_WHITE,
    lineHeight: 20,
  },
  rowTitleRed: {
    color: RED,
  },
  rowSub: {
    fontSize: 12.5,
    color: TEXT_GRAY,
    marginTop: 3,
    lineHeight: 17,
  },
  rowAuxWrap: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flexShrink: 0,
  },
  rowAux: {
    fontSize: 14,
    color: TEXT_GRAY_DIM,
  },

  /* ===== toggle ===== */
  toggleWrap: {
    flexShrink: 0,
  },

  /* ===== footer ===== */
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
    marginTop: 18,
    paddingHorizontal: 10,
  },
  footerIcon: {
    width: 30,
    height: 30,
    borderRadius: 15,
    borderWidth: 1.4,
    borderColor: 'rgba(255, 140, 50, 0.5)',
    backgroundColor: 'rgba(255, 130, 40, 0.05)',
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 2,
  },
  footerText: {
    flex: 1,
    fontSize: 13,
    color: TEXT_GRAY,
    lineHeight: 21,
    textAlign: 'center',
  },

  /* ===== modal ===== */
  modalOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
    zIndex: 100,
  },
  modal: {
    backgroundColor: CARD_BG,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 24,
    padding: 24,
    width: '100%',
    maxWidth: 340,
    ...SHADOWS.xl,
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: TEXT_WHITE,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalText: {
    fontSize: 14,
    lineHeight: 20,
    color: TEXT_GRAY,
    marginBottom: 12,
    textAlign: 'center',
  },
  modalWarning: {
    fontSize: 14,
    fontWeight: '600',
    color: TEXT_WHITE,
    marginTop: 16,
    marginBottom: 8,
    textAlign: 'center',
  },
  confirmInput: {
    borderWidth: 2,
    borderColor: 'rgba(255, 255, 255, 0.1)',
    backgroundColor: ICON_BG,
    borderRadius: 12,
    padding: 12,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 4,
    textAlign: 'center',
    color: TEXT_WHITE,
    marginBottom: 20,
  },
  modalActions: {
    flexDirection: 'row',
    gap: 12,
  },
  modalBtnCancel: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: ICON_BG,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    alignItems: 'center',
  },
  modalBtnCancelText: {
    fontSize: 15,
    fontWeight: '600',
    color: TEXT_WHITE,
  },
  modalBtnDanger: {
    flex: 1,
    paddingVertical: 14,
    borderRadius: 16,
    backgroundColor: RED,
    alignItems: 'center',
    ...SHADOWS.glowRed,
  },
  modalBtnDangerText: {
    fontSize: 15,
    fontWeight: '700',
    color: '#fff',
  },
  modalBtnDisabled: {
    opacity: 0.4,
  },

  /* ===== reindex button ===== */
  reindexBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 16,
  },
  reindexBtnText: {
    fontSize: 15.5,
    fontWeight: '600',
    color: TEXT_WHITE,
    lineHeight: 20,
  },
  reindexResult: {
    fontSize: 13,
    paddingHorizontal: 16,
    paddingBottom: 14,
    lineHeight: 18,
  },
  reindexSuccess: {
    color: '#5cb85c',
  },
  reindexError: {
    color: RED,
  },
});
