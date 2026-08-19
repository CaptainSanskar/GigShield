import React, { useCallback } from 'react';
import {
  View,
  Text,
  Image,
  StyleSheet,
  ScrollView,
  Alert,
  Linking,
  Pressable,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  Svg,
  Path,
  Rect,
  Circle,
  Ellipse,
  G,
  Defs,
  RadialGradient,
  LinearGradient as SvgGrad,
  Stop,
} from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { signOut } from '../services/auth';
import PressableScale from '../components/ui/PressableScale';
import { showAlert } from '../utils/alert';

// ─── Local contacts data (matching the design exactly) ───

const GOVERNMENT_CONTACTS = [
  { id: 'police', name: 'Police', number: '100', alt: '112', iconBg: '#123a5e', iconType: 'police' },
  { id: 'ambulance', name: 'Ambulance', number: '108', alt: '112', iconBg: '#3a1414', iconType: 'ambulance' },
  { id: 'fire', name: 'Fire Brigade', number: '101', alt: '112', iconBg: '#3a2410', iconType: 'fire' },
  { id: 'women', name: 'Women Helpline', number: '1091', alt: '181', iconBg: '#2a1a3a', iconType: 'women' },
];

const LEGAL_CONTACTS = [
  { id: 'labour', name: 'Labour Helpline (e-Shram)', number: '14434', alt: '1800-889-6811', iconBg: '#241a3a', iconType: 'labour' },
  { id: 'nalsa', name: 'NALSA Legal Aid', number: '15100', alt: null, iconBg: '#241a3a', iconType: 'nalsa' },
  { id: 'consumer', name: 'Consumer Helpline', number: '1800-11-4000', alt: '1915', iconBg: '#241a3a', iconType: 'consumer' },
];

// ─── SVG Icon Components ───

function PhoneIcon({ size = 15, color = '#fff' }) {
  return (
    <Svg viewBox="0 0 24 24" width={size} height={size}>
      <Path
        d="M6.6 10.8c1.4 2.8 3.8 5.2 6.6 6.6l2.2-2.2c.3-.3.7-.4 1.1-.2 1.2.4 2.5.6 3.8.6.6 0 1 .4 1 1V20c0 .6-.4 1-1 1C10.6 21 3 13.4 3 4c0-.6.4-1 1-1h3.5c.6 0 1 .4 1 1 0 1.3.2 2.6.6 3.8.1.4 0 .8-.3 1.1L6.6 10.8Z"
        fill={color}
      />
    </Svg>
  );
}

function ContactIconSvg({ type }) {
  switch (type) {
    case 'police':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path d="M12 2 4 5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V5l-8-3Z" fill="#3ea6ff" />
          <Path d="M12 8.5 13 11h2.5l-2 1.6.8 2.6L12 13.7l-2.3 1.5.8-2.6-2-1.6H11l1-2.5Z" fill="#0c2a45" />
        </Svg>
      );
    case 'ambulance':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <G transform="translate(12,12)">
            <Rect x={-1.7} y={-9.5} width={3.4} height={19} rx={1.7} fill="#ff5a4d" />
            <G transform="rotate(60)">
              <Rect x={-1.7} y={-9.5} width={3.4} height={19} rx={1.7} fill="#ff5a4d" />
            </G>
            <G transform="rotate(120)">
              <Rect x={-1.7} y={-9.5} width={3.4} height={19} rx={1.7} fill="#ff5a4d" />
            </G>
          </G>
        </Svg>
      );
    case 'fire':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path
            d="M12.7 2.2c1.2 2.6-2.1 4.4-2.1 8.2a3.4 3.4 0 0 0 6.8 0c0-1.6-.7-2.6-1.4-3.4.4 1.7-.5 2.3-1 1.8.8-1.8-.6-3.1-.6-4.9-.9 1.3-2.2 1.7-2.2 3.1 0 .4-.1.7-.2 1-1.1-1.3-1.5-3.4.7-5.8Zm-.4 19.6c-4.3 0-7.8-3-7.8-7.2 0-2.2 1-4 2.2-5.5-.3 2.2.8 3.3 2 2.6-.6-2.2.7-3.7 1.7-4.9-.1 2.1 1 2.9 2.1 2.2.4 2 2 2.6 2 4.5-.5-.2-1.1-.1-1.5.4.7.6 1.2 1.6 1.2 2.8 0 .9-.6 1.5-1.4 1.4.6.6 1 1.5 1 2.5 0 .8-.8 1.4-1.5 1.4Z"
            fill="#ff9a3d"
          />
        </Svg>
      );
    case 'women':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Circle cx={12} cy={7} r={4} fill="#c98bff" />
          <Path d="M12 12c-4.4 0-8 2.7-8 6v1h16v-1c0-3.3-3.6-6-8-6Z" fill="#c98bff" />
        </Svg>
      );
    case 'labour':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path d="M9 4h6a2 2 0 0 1 2 2v1h3a1 1 0 0 1 1 1v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a1 1 0 0 1 1-1h3V6a2 2 0 0 1 2-2Zm0 3h6V6H9v1Z" fill="#a98bff" />
        </Svg>
      );
    case 'nalsa':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path d="M12 3v18M6 7l-4 6a4 4 0 0 0 8 0l-4-6Zm12 0l-4 6a4 4 0 0 0 8 0l-4-6ZM4 21h16M6 7h12" fill="none" stroke="#a98bff" strokeWidth={1.6} />
        </Svg>
      );
    case 'consumer':
      return (
        <Svg viewBox="0 0 24 24" width={24} height={24}>
          <Path d="M4 13a8 8 0 0 1 16 0" fill="none" stroke="#a98bff" strokeWidth={1.8} />
          <Rect x={3} y={13} width={4} height={6} rx={1.5} fill="#a98bff" />
          <Rect x={17} y={13} width={4} height={6} rx={1.5} fill="#a98bff" />
        </Svg>
      );
    default:
      return null;
  }
}

function HeaderShieldIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={20} height={20}>
      <Path d="M12 2 4 5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V5l-8-3Z" stroke="#ff7a45" strokeWidth={1.6} fill="none" />
      <Path d="M12 8v5M9.5 10.5h5" stroke="#ff7a45" strokeWidth={1.8} strokeLinecap="round" />
    </Svg>
  );
}

function SignOutShieldIcon() {
  return (
    <Svg viewBox="0 0 24 24" width={24} height={24}>
      <Path d="M12 2 4 5v6c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V5l-8-3Z" fill="none" stroke="#ff5a2e" strokeWidth={1.5} />
      <Path d="M9.6 11.2V9.5a2.4 2.4 0 0 1 4.8 0v1.7" fill="none" stroke="#ff5a2e" strokeWidth={1.5} strokeLinecap="round" />
      <Rect x={8.7} y={11} width={6.6} height={5.4} rx={1.2} fill="#ff5a2e" />
    </Svg>
  );
}

function HeroArt() {
  return (
    <Svg viewBox="0 0 420 200" preserveAspectRatio="xMidYMid slice" style={StyleSheet.absoluteFill}>
      <Defs>
        <RadialGradient id="glow" cx="70%" cy="45%" r="60%">
          <Stop offset="0%" stopColor="#ff5a2e" stopOpacity={0.55} />
          <Stop offset="55%" stopColor="#7a1f10" stopOpacity={0.35} />
          <Stop offset="100%" stopColor="#0a0807" stopOpacity={1} />
        </RadialGradient>
        <SvgGrad id="sky" x1="0" y1="0" x2="0" y2="1">
          <Stop offset="0%" stopColor="#150a08" />
          <Stop offset="100%" stopColor="#2a120a" />
        </SvgGrad>
      </Defs>
      <Rect width={420} height={200} fill="url(#sky)" />
      <Rect width={420} height={200} fill="url(#glow)" />
      <G fill="#160d0a">
        <Rect x={230} y={90} width={26} height={110} />
        <Rect x={258} y={60} width={20} height={140} />
        <Rect x={280} y={100} width={30} height={100} />
        <Rect x={312} y={75} width={18} height={125} />
        <Rect x={332} y={110} width={24} height={90} />
        <Rect x={358} y={85} width={20} height={115} />
        <Rect x={380} y={65} width={22} height={135} />
        <Rect x={404} y={95} width={16} height={105} />
      </G>
      <G transform="translate(295,55)" opacity={0.85}>
        <Path d="M40 0 L78 14 V46 C78 78 58 96 40 104 C22 96 2 78 2 46 V14 Z" fill="none" stroke="#ff8a4d" strokeWidth={2.2} />
        <Path d="M40 30 V60 M25 45 H55" stroke="#ffb27a" strokeWidth={6} strokeLinecap="round" />
      </G>
      <G fill="#0f0906">
        <Ellipse cx={150} cy={188} rx={34} ry={6} />
        <Rect x={128} y={140} width={10} height={45} rx={4} />
        <Rect x={150} y={150} width={34} height={8} rx={4} />
        <Circle cx={120} cy={188} r={14} />
        <Circle cx={178} cy={188} r={14} />
        <Circle cx={152} cy={118} r={12} />
        <Rect x={140} y={128} width={26} height={34} rx={6} />
        <Rect x={160} y={98} width={24} height={26} rx={4} />
      </G>
      <G fill="#0f0906">
        <Circle cx={220} cy={150} r={6} />
        <Rect x={215} y={158} width={10} height={30} rx={3} />
        <Circle cx={240} cy={150} r={6} />
        <Rect x={235} y={158} width={10} height={30} rx={3} />
      </G>
      <G fill="#0f0906">
        <Circle cx={325} cy={128} r={9} />
        <Rect x={313} y={140} width={24} height={48} rx={6} />
        <Rect x={330} y={150} width={14} height={20} rx={3} />
      </G>
    </Svg>
  );
}

// ─── Main Component ───

export default function EmergencyContactsScreen({ navigation }) {
  const insets = useSafeAreaInsets();

  const callNumber = useCallback((number) => {
    Linking.openURL(`tel:${number}`).catch(() => {
      showAlert('Error', 'Unable to make phone call');
    });
  }, []);

  const handleSignOut = useCallback(() => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          try {
            await signOut();
          } catch (e) {
            // Sign out handled by auth state
          }
        },
      },
    ]);
  }, []);

  const headerPadTop = Math.max(insets.top + 8, 48);

  return (
    <View style={styles.container}>
      {/* Fixed header */}
      <View style={[styles.headerFixed, { paddingTop: headerPadTop }]}>
        <Pressable
          onPress={() => navigation.goBack()}
          style={styles.backBtn}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={22} color="#ff5a2e" />
        </Pressable>
        <View style={styles.headerIcon}>
          <HeaderShieldIcon />
        </View>
        <Text style={styles.headerTitle}>Emergency Contacts</Text>
      </View>

      {/* Scrollable content */}
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: headerPadTop + 38 + 16 + 8 },
        ]}
        showsVerticalScrollIndicator={false}
      >
        {/* Hero */}
        <View style={styles.hero}>
          <Image
            source={require('../../assets/emergency-banner.jpg')}
            style={styles.heroImage}
            resizeMode="cover"
          />
          <View style={styles.heroOverlay} />
          <LinearGradient
            colors={[
              'rgba(10,8,7,0.50)',
              'rgba(10,8,7,0.25)',
              'rgba(10,8,7,0.08)',
              'rgba(10,8,7,0.02)',
            ]}
            locations={[0, 0.38, 0.68, 1]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={styles.heroContent}>
            <View style={styles.heroCall}>
              <PhoneIcon size={26} />
            </View>
            <View>
              <Text style={styles.heroNum}>112</Text>
              <Text style={styles.heroLabel}>NATIONAL EMERGENCY</Text>
              <View style={styles.heroTag}>
                <Text style={styles.heroTagText}>Free · 24/7</Text>
              </View>
            </View>
          </View>
        </View>

        {/* ─── Emergency Services ─── */}
        <View style={styles.sectionHead}>
          <Text style={[styles.sectionLabel, { color: '#ff5a2e' }]}>
            EMERGENCY SERVICES
          </Text>
          <LinearGradient
            colors={['rgba(255,90,46,0.7)', 'rgba(255,90,46,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.sectionLine}
          />
        </View>

        {GOVERNMENT_CONTACTS.map((c) => (
          <PressableScale
            key={c.id}
            style={styles.card}
            onPress={() => callNumber(c.number)}
            hapticType="medium"
            accessibilityLabel={`Call ${c.name} at ${c.number}`}
            accessibilityRole="button"
            accessibilityHint={`Opens phone dialer to call ${c.name}`}
          >
            <View style={[styles.iconTile, { backgroundColor: c.iconBg }]}>
              <ContactIconSvg type={c.iconType} />
            </View>
            <View style={styles.info}>
              <Text style={styles.cardTitle}>{c.name}</Text>
              <View style={styles.meta}>
                <Text style={[styles.metaNum, { color: '#ff7a45' }]}>{c.number}</Text>
                <Text style={styles.metaSep}>·</Text>
                <Text style={styles.metaPrimary}>Primary</Text>
                <View style={{ flex: 1 }} />
                {c.alt && <Text style={styles.metaAlt}>Alt: {c.alt}</Text>}
              </View>
            </View>
            <LinearGradient
              colors={['#ff6a3d', '#d94a1f']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.callBtn}
            >
              <PhoneIcon size={15} />
              <Text style={styles.callBtnText}>CALL</Text>
            </LinearGradient>
          </PressableScale>
        ))}

        {/* ─── Legal & Labour Support ─── */}
        <View style={[styles.sectionHead, { marginTop: 26 }]}>
          <Text style={[styles.sectionLabel, { color: '#8b6cf0' }]}>
            LEGAL &amp; LABOUR SUPPORT
          </Text>
          <LinearGradient
            colors={['rgba(139,108,240,0.7)', 'rgba(139,108,240,0)']}
            start={{ x: 0, y: 0.5 }}
            end={{ x: 1, y: 0.5 }}
            style={styles.sectionLine}
          />
        </View>

        {LEGAL_CONTACTS.map((c) => (
          <PressableScale
            key={c.id}
            style={styles.card}
            onPress={() => callNumber(c.number)}
            hapticType="medium"
            accessibilityLabel={`Call ${c.name} at ${c.number}`}
            accessibilityRole="button"
            accessibilityHint={`Opens phone dialer to call ${c.name}`}
          >
            <View style={[styles.iconTile, { backgroundColor: c.iconBg }]}>
              <ContactIconSvg type={c.iconType} />
            </View>
            <View style={styles.info}>
              <Text style={styles.cardTitle}>{c.name}</Text>
              <View style={styles.meta}>
                <Text style={[styles.metaNum, { color: '#b39dff' }]}>{c.number}</Text>
              </View>
            </View>
            <LinearGradient
              colors={['#6f52d9', '#4f3aa8']}
              start={{ x: 0.5, y: 0 }}
              end={{ x: 0.5, y: 1 }}
              style={styles.callBtn}
            >
              <PhoneIcon size={15} />
              <Text style={styles.callBtnText}>CALL</Text>
            </LinearGradient>
          </PressableScale>
        ))}

        {/* ─── Sign Out ─── */}
        <PressableScale
          style={styles.signOut}
          onPress={handleSignOut}
          hapticType="medium"
          accessibilityLabel="Sign out"
          accessibilityRole="button"
          accessibilityHint="Signs out from GigShield"
        >
          <View style={styles.signOutIcon}>
            <SignOutShieldIcon />
          </View>
          <View style={styles.info}>
            <Text style={styles.signOutTitle}>Sign Out</Text>
            <Text style={styles.signOutSub}>Securely sign out from GigShield</Text>
          </View>
          <Svg viewBox="0 0 24 24" width={20} height={20}>
            <Path
              d="M9 6l6 6-6 6"
              fill="none"
              stroke="#ff5a2e"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </Svg>
        </PressableScale>

        {/* Bottom spacing */}
        <View style={{ height: 26 }} />
      </ScrollView>
    </View>
  );
}

// ─── Styles ───

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0d0b09',
  },

  // Fixed header
  headerFixed: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 18,
    paddingBottom: 16,
    backgroundColor: '#0d0b09',
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(10,8,7,0.7)',
    borderWidth: 1,
    borderColor: 'rgba(255,90,46,0.3)',
  },
  headerIcon: {
    width: 38,
    height: 38,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,90,46,0.08)',
    borderWidth: 1,
    borderColor: 'rgba(255,90,46,0.35)',
    borderRadius: 10,
    shadowColor: '#ff5a2e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.45,
    shadowRadius: 6,
    elevation: 6,
  },
  headerTitle: {
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: -0.3,
    color: '#f5f3f0',
  },

  // Scroll
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 18,
    paddingBottom: 0,
  },

  // Hero
  hero: {
    position: 'relative',
    borderRadius: 20,
    overflow: 'hidden',
    marginBottom: 22,
    borderWidth: 1,
    borderColor: 'rgba(255,90,46,0.35)',
    backgroundColor: '#0a0807',
    width: '100%',
    aspectRatio: 2,
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0,0,0,0.15)',
  },
  heroImage: {
    width: '100%',
    height: '100%',
  },
  heroContent: {
    position: 'relative',
    zIndex: 2,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    height: '100%',
    paddingHorizontal: 18,
  },
  heroCall: {
    width: 64,
    height: 64,
    minWidth: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#d94a1f',
    shadowColor: '#ff3c1e',
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 22,
    elevation: 10,
  },
  heroNum: {
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 38,
    color: '#f5f3f0',
  },
  heroLabel: {
    fontSize: 12.5,
    letterSpacing: 0.5,
    color: '#9a938c',
    fontWeight: '700',
    marginTop: 4,
  },
  heroTag: {
    alignSelf: 'flex-start',
    marginTop: 8,
    backgroundColor: 'rgba(220,50,30,0.9)',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  heroTagText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#fff',
  },

  // Section headers
  sectionHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
    marginBottom: 12,
  },
  sectionLabel: {
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 1.2,
  },
  sectionLine: {
    width: 90,
    height: 1,
  },
  sectionSub: {
    flex: 1,
    textAlign: 'right',
    fontSize: 12,
    color: '#9a938c',
  },

  // Contact cards
  card: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15120f',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    borderRadius: 16,
    padding: 14,
    marginBottom: 10,
  },
  iconTile: {
    width: 52,
    height: 52,
    minWidth: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
    minWidth: 0,
    marginLeft: 14,
  },
  cardTitle: {
    fontSize: 16.5,
    fontWeight: '600',
    color: '#f5f3f0',
    marginBottom: 3,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: 6,
    flexWrap: 'wrap',
  },
  metaNum: {
    fontSize: 13.5,
    fontWeight: '700',
  },
  metaSep: {
    fontSize: 13.5,
    color: '#6f6a65',
  },
  metaPrimary: {
    fontSize: 12.5,
    color: '#9a938c',
  },
  metaAlt: {
    fontSize: 12.5,
    color: '#6f6a65',
    paddingRight: 6,
  },

  // Call button
  callBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    paddingHorizontal: 16,
    paddingVertical: 11,
    borderRadius: 11,
  },
  callBtnText: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#fff',
  },

  // Sign Out
  signOut: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    marginTop: 18,
    padding: 16,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: 'rgba(255,80,50,0.45)',
    backgroundColor: 'rgba(120,25,15,0.28)',
  },
  signOutIcon: {
    width: 52,
    height: 52,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'rgba(255,80,50,0.1)',
  },
  signOutTitle: {
    fontSize: 16.5,
    fontWeight: '700',
    color: '#ff5a2e',
  },
  signOutSub: {
    fontSize: 12.5,
    color: '#9a938c',
    marginTop: 2,
  },
});
