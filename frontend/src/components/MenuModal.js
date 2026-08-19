import React, { useEffect, useRef, useState, useCallback, Fragment } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
  TouchableWithoutFeedback,
  ScrollView,
  Platform,
  Image,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../constants/theme';
import { signOut } from '../services/auth';
import PressableScale from './ui/PressableScale';

const SECTIONS = [
  {
    label: 'Main',
    items: [
      { key: 'Chat', title: 'AI Legal Advisor', desc: 'Chat with your assistant', color: COLORS.lavender, icon: 'chatbubble-ellipses' },
      { key: 'EvidenceVault', title: 'Evidence Vault', desc: 'All your evidence in one place', color: COLORS.orange, icon: 'shield' },
      { key: 'EmergencyContacts', title: 'Emergency SOS', desc: 'Quick access to help', color: COLORS.red, icon: 'warning' },
    ],
  },
  {
    label: 'Tools',
    items: [
      { key: 'DocumentAnalyzer', title: 'Document Scanner', desc: 'Scan & analyze legal docs', color: COLORS.purple, icon: 'document-text' },
      { key: 'LetterGenerator', title: 'Report Generator', desc: 'Draft letters & appeals', color: COLORS.green, icon: 'create' },
      { key: 'PolicyRadar', title: 'Policy Radar', desc: 'Catch silent policy changes', color: COLORS.orange, icon: 'radar', logo: require('../../assets/radar.png') },
      { key: 'KnowYourRights', title: 'Legal Resources', desc: 'Know your rights as a worker', color: COLORS.cyan, icon: 'book' },
    ],
  },
  {
    label: 'More',
    items: [
      { key: 'PlatformSupport', title: 'Platform Support', desc: 'Swiggy & Zomato help', color: COLORS.peachDark, icon: 'help-circle' },
      { key: 'Settings', title: 'Settings', desc: 'App preferences & data', color: COLORS.cyan, icon: 'settings-outline' },
    ],
  },
];

const ITEM_COLORS = {};
SECTIONS.forEach(s => s.items.forEach(i => { ITEM_COLORS[i.key] = i.color; }));

const FLAT_ITEMS = SECTIONS.flatMap(s => s.items);

const GLIDER_CSS = `
/* ===== Exact dark theme glow slider from Uiverse.io (visual only) ===== */
.gglider-container {
  --main-color: #f7e479;
  --main-color-opacity: #f7e4791c;
  position: relative;
  width: 100%;
}

/* Track - thin vertical line on left */
.gglider-track {
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  background: linear-gradient(0deg, rgba(0,0,0,0) 0%, rgba(27,27,27,1) 50%, rgba(0,0,0,0) 100%);
  width: 1px;
  z-index: 0;
  pointer-events: none;
}

/* Glider bar - the animated highlight (position driven by React state) */
.gglider-bar {
  position: relative;
  width: 100%;
  background: linear-gradient(0deg, rgba(0,0,0,0) 0%, var(--main-color) 50%, rgba(0,0,0,0) 100%);
  transition: transform 0.5s cubic-bezier(0.37, 1.95, 0.66, 0.56);
  will-change: transform;
  z-index: 1;
}

/* Glow effect (blur) */
.gglider-bar::before {
  content: "";
  position: absolute;
  height: 80%;
  width: 360%;
  top: 50%;
  left: 50%;
  transform: translate(-50%, -50%);
  background: var(--main-color);
  filter: blur(16px);
  border-radius: 2px;
}

/* Gradient trail to the right */
.gglider-bar::after {
  content: "";
  position: absolute;
  left: 0;
  height: 100%;
  width: 150px;
  background: linear-gradient(90deg, var(--main-color-opacity) 0%, rgba(0,0,0,0) 100%);
  border-radius: 0 4px 4px 0;
}

/* Item rows */
.gglider-item {
  cursor: pointer;
  position: relative;
  transition: color 0.3s ease-in-out;
  z-index: 5;
  padding: 10px 16px;
  margin: 0 10px;
  border-radius: 12px;
  display: flex;
  flex-direction: row;
  align-items: center;
  gap: 12px;
}
.gglider-item.active {
  color: var(--main-color);
}

/* Section labels */
.gglider-section-label {
  color: rgba(250, 250, 248, 0.35);
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 1.2px;
  text-transform: uppercase;
  padding: 14px 20px 8px;
}

/* Dividers */
.gglider-divider {
  height: 1px;
  background: rgba(250, 250, 248, 0.05);
  margin: 8px 20px;
}

/* Icon circle */
.gglider-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

/* Text */
.gglider-title {
  color: #FAFAF8;
  font-size: 15px;
  font-weight: 600;
  line-height: 20px;
  transition: color 0.3s ease-in-out;
}
.gglider-item.active .gglider-title {
  color: var(--main-color);
}
.gglider-desc {
  color: rgba(250, 250, 248, 0.35);
  font-size: 12px;
  line-height: 16px;
  margin-top: 1px;
  font-weight: 500;
}
`;

function WebMenuItems({ activeIndex, onSelect, onHover, onHoverEnd }) {
  const containerRef = useRef(null);
  const itemRefs = useRef({});
  const [glider, setGlider] = useState({ y: 0, height: 0, ready: false });

  const measure = useCallback((index) => {
    const el = itemRefs.current[index];
    if (!el) return;
    // Use offsetTop/offsetHeight (local layout coords, immune to ancestor
    // CSS transforms) instead of getBoundingClientRect which is affected by
    // the global scale() wrapper on the canvas.
    setGlider({ y: el.offsetTop, height: el.offsetHeight, ready: true });
  }, []);

  useEffect(() => {
    measure(activeIndex);
  }, [activeIndex, measure]);

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: GLIDER_CSS }} />
      <div className="gglider-container" ref={containerRef}>
        {SECTIONS.map((section, sIdx) => (
          <Fragment key={section.label}>
            <div className="gglider-section-label">{section.label}</div>
            {section.items.map((item) => {
              const index = FLAT_ITEMS.findIndex(i => i.key === item.key);
              const isActive = activeIndex === index;
              return (
                <Fragment key={item.key}>
                  <div
                    ref={(el) => { if (el) itemRefs.current[index] = el; }}
                    className={`gglider-item${isActive ? ' active' : ''}`}
                    onMouseEnter={() => onHover(index)}
                    onMouseLeave={onHoverEnd}
                    onClick={() => onSelect(index)}
                  >
                    <div
                      className="gglider-icon"
                      style={{ backgroundColor: item.color + '15' }}
                    >
                      {item.logo ? (
                        <img src={item.logo} alt="" style={{ width: 25, height: 25, objectFit: 'contain' }} />
                      ) : (
                        <Ionicons name={item.icon} size={20} color={item.color} />
                      )}
                    </div>
                    <div>
                      <div className="gglider-title">{item.title}</div>
                      <div className="gglider-desc">{item.desc}</div>
                    </div>
                  </div>
                </Fragment>
              );
            })}
            {sIdx < SECTIONS.length - 1 && <div className="gglider-divider" />}
          </Fragment>
        ))}
        <div className="gglider-track">
          <div
            className="gglider-bar"
            style={{
              transform: `translateY(${glider.y}px)`,
              height: glider.height,
              opacity: glider.ready ? 1 : 0,
              transition: glider.ready
                ? 'transform 0.5s cubic-bezier(0.37, 1.95, 0.66, 0.56), height 0.5s cubic-bezier(0.37, 1.95, 0.66, 0.56)'
                : 'none',
            }}
          />
        </div>
      </div>
    </>
  );
}

export default function MenuModal({ visible, onClose, navigation, currentScreen }) {
  const { width: SCREEN_W } = useWindowDimensions();
  const SLIDE_DISTANCE = Math.max(SCREEN_W, 400);
  const slideAnim = useRef(new Animated.Value(SLIDE_DISTANCE)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [isVisible, setIsVisible] = useState(false);
  const insets = useSafeAreaInsets();

  const initialIndex = FLAT_ITEMS.findIndex(item => item.key === currentScreen);
  const [selectedIndex, setSelectedIndex] = useState(initialIndex >= 0 ? initialIndex : 0);
  const [hoveredIndex, setHoveredIndex] = useState(null);

  // ===== Native (iOS/Android) path — hooks must run on EVERY render,
  // before any early return, or React throws "Rendered more hooks than
  // during the previous render" when the modal opens/closes. =====
  const gliderY = useRef(new Animated.Value(0)).current;
  const gliderH = useRef(new Animated.Value(0)).current;
  const gliderOpacity = useRef(new Animated.Value(0)).current;
  const itemLayouts = useRef({});
  const [gliderReady, setGliderReady] = useState(false);

  const moveGliderTo = useCallback((key, animated = true) => {
    const layout = itemLayouts.current[key];
    if (!layout) return;
    setGliderReady(true);
    if (animated) {
      Animated.parallel([
        Animated.parallel([
          Animated.spring(gliderY, { toValue: layout.y, damping: 20, stiffness: 150, useNativeDriver: true }),
          Animated.timing(gliderOpacity, { toValue: 1, duration: 180, useNativeDriver: true }),
        ]),
        Animated.spring(gliderH, { toValue: layout.height, damping: 20, stiffness: 150, useNativeDriver: false }),
      ]).start();
    } else {
      gliderY.setValue(layout.y);
      gliderH.setValue(layout.height);
      gliderOpacity.setValue(1);
    }
  }, [gliderY, gliderH, gliderOpacity]);

  const handleItemLayout = useCallback((key, event) => {
    const { y, height } = event.nativeEvent.layout;
    itemLayouts.current[key] = { y, height };
  }, []);

  const handlePressNative = useCallback((key) => {
    setSelectedIndex(FLAT_ITEMS.findIndex(i => i.key === key));
    moveGliderTo(key, true);
    if (key === currentScreen) {
      onClose();
      return;
    }
    navigation.navigate(key);
    setTimeout(() => onClose(), 50);
  }, [moveGliderTo, currentScreen, navigation, onClose]);

  useEffect(() => {
    if (visible && currentScreen) {
      const timer = setTimeout(() => {
        if (itemLayouts.current[currentScreen]) {
          moveGliderTo(currentScreen, false);
        }
      }, 350);
      return () => clearTimeout(timer);
    }
  }, [visible, currentScreen, moveGliderTo]);

  const handleSignOut = async () => {
    try {
      await signOut();
    } catch (e) {
      console.warn('[MenuModal] signOut failed:', e);
    } finally {
      onClose();
    }
  };

  useEffect(() => {
    let anim;
    if (visible) {
      setIsVisible(true);
      anim = Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          damping: 20,
          stiffness: 150,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 250,
          useNativeDriver: true,
        }),
      ]);
      anim.start();
    } else {
      anim = Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: SLIDE_DISTANCE,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]);
      anim.start(() => setIsVisible(false));
    }
    return () => anim?.stop();
  }, [visible]);

  const activeIndex = hoveredIndex !== null ? hoveredIndex : selectedIndex;

  const handlePress = useCallback((index) => {
    setSelectedIndex(index);
    const key = FLAT_ITEMS[index].key;
    if (key === currentScreen) {
      onClose();
      return;
    }
    navigation.navigate(key);
    setTimeout(() => onClose(), 50);
  }, [currentScreen, navigation, onClose]);

  const handleHover = useCallback((index) => {
    setHoveredIndex(index);
  }, []);

  const handleHoverEnd = useCallback(() => {
    setHoveredIndex(null);
  }, []);

  const isWeb = Platform.OS === 'web';

  if (!isVisible && !visible) return null;

  if (isWeb) {
    return (
      <View style={styles.container}>
        <TouchableWithoutFeedback onPress={onClose} accessibilityLabel="Close menu">
          <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
        </TouchableWithoutFeedback>

        <Animated.View style={[styles.panel, { transform: [{ translateX: slideAnim }] }]}>
          <View style={[styles.panelHeader, { paddingTop: Math.max(insets.top + 16, 52) }]}>
            <View style={styles.logoContainer}>
              <LinearGradient
                colors={[COLORS.accent, COLORS.orangeDark]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.logoGlow}
              >
                <Text style={styles.logoText}>GS</Text>
              </LinearGradient>
            </View>
            <View>
              <Text style={styles.panelTitle} accessibilityRole="header">GigShield</Text>
              <Text style={styles.panelSubtitle}>Legal Assistant</Text>
            </View>
          </View>

          <View style={styles.divider} />

          <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
            <WebMenuItems
              activeIndex={activeIndex}
              onSelect={handlePress}
              onHover={handleHover}
              onHoverEnd={handleHoverEnd}
            />
          </ScrollView>

          <View style={styles.panelFooter}>
            <PressableScale
              style={styles.signOutBtn}
              onPress={handleSignOut}
              accessibilityLabel="Sign out"
              accessibilityRole="button"
            >
              <Ionicons name="log-out-outline" size={18} color={COLORS.red} style={styles.signOutIcon} />
              <Text style={styles.signOutText}>Sign Out</Text>
            </PressableScale>
            <Text style={styles.footerText}>v1.0 — Made for Gig Workers</Text>
          </View>
        </Animated.View>
      </View>
    );
  }

  // ===== Native (iOS/Android) path =====
  const selectedKey = FLAT_ITEMS[selectedIndex]?.key;
  const getGliderColor = (key) => ITEM_COLORS[key] || COLORS.accent;

  return (
    <View style={styles.container}>
      <TouchableWithoutFeedback onPress={onClose} accessibilityLabel="Close menu">
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[styles.panel, { transform: [{ translateX: slideAnim }] }]}>
        <View style={[styles.panelHeader, { paddingTop: Math.max(insets.top + 16, 52) }]}>
          <View style={styles.logoContainer}>
            <LinearGradient
              colors={[COLORS.accent, COLORS.orangeDark]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.logoGlow}
            >
              <Text style={styles.logoText}>GS</Text>
            </LinearGradient>
          </View>
          <View>
            <Text style={styles.panelTitle} accessibilityRole="header">GigShield</Text>
            <Text style={styles.panelSubtitle}>Legal Assistant</Text>
          </View>
        </View>

        <View style={styles.divider} />

        <ScrollView style={styles.scrollArea} contentContainerStyle={styles.scrollContent}>
          <View style={styles.itemsContainer}>
            {gliderReady && (
              <Animated.View
                pointerEvents="none"
                style={[styles.gliderTrackNative, { opacity: gliderOpacity }]}
              >
                <Animated.View
                  style={[
                    styles.gliderNative,
                    { transform: [{ translateY: gliderY }], height: gliderH },
                  ]}
                >
                  <View style={[styles.gliderLine, { backgroundColor: getGliderColor(selectedKey) }]} />
                  <View
                    style={[
                      styles.gliderGlow,
                      { backgroundColor: getGliderColor(selectedKey), shadowColor: getGliderColor(selectedKey) },
                    ]}
                  />
                  <LinearGradient
                    colors={[getGliderColor(selectedKey) + '40', 'transparent']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 1, y: 0 }}
                    style={styles.gliderTrail}
                  />
                </Animated.View>
              </Animated.View>
            )}

            {SECTIONS.map((section, sIdx) => (
              <View key={section.label} style={styles.section}>
                <Text style={styles.sectionLabel} accessibilityRole="header">{section.label}</Text>
                {section.items.map((item) => {
                  const isActive = selectedIndex === FLAT_ITEMS.findIndex(i => i.key === item.key);
                  return (
                    <PressableScale
                      key={item.key}
                      style={[styles.row, isActive && styles.rowActive]}
                      onPress={() => handlePressNative(item.key)}
                      onLayout={(e) => handleItemLayout(item.key, e)}
                      accessibilityLabel={item.title}
                      accessibilityRole="button"
                    >
                      <View style={[styles.iconCircle, { backgroundColor: item.color + '15' }]}>
                        {item.logo ? (
                          <Image source={item.logo} style={{ width: 25, height: 25 }} resizeMode="contain" />
                        ) : (
                          <Ionicons name={item.icon} size={20} color={item.color} />
                        )}
                      </View>
                      <View style={styles.rowText}>
                        <Text style={[styles.rowTitle, isActive && styles.rowTitleActive]}>{item.title}</Text>
                        <Text style={styles.rowDesc}>{item.desc}</Text>
                      </View>
                    </PressableScale>
                  );
                })}
                {sIdx < SECTIONS.length - 1 && <View style={styles.sectionDivider} />}
              </View>
            ))}
          </View>
        </ScrollView>

        <View style={styles.panelFooter}>
          <PressableScale
            style={styles.signOutBtn}
            onPress={handleSignOut}
            accessibilityLabel="Sign out"
            accessibilityRole="button"
          >
            <Ionicons name="log-out-outline" size={18} color={COLORS.red} style={styles.signOutIcon} />
            <Text style={styles.signOutText}>Sign Out</Text>
          </PressableScale>
          <Text style={styles.footerText}>v1.0 — Made for Gig Workers</Text>
        </View>
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 999,
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
  },
  panel: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    width: '78%',
    maxWidth: 340,
    backgroundColor: COLORS.background,
    borderLeftWidth: 1,
    borderLeftColor: COLORS.borderLight,
    ...SHADOWS.xl,
  },
  panelHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingBottom: 16,
    paddingHorizontal: 20,
    gap: 12,
  },
  logoContainer: { width: 48, height: 48 },
  logoGlow: {
    width: 48,
    height: 48,
    borderRadius: 14,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glowAccent,
  },
  logoText: { color: COLORS.white, fontSize: 18, fontWeight: '800', letterSpacing: 1 },
  panelTitle: { color: COLORS.textPrimary, fontSize: 20, fontWeight: '800', letterSpacing: 0.3 },
  panelSubtitle: { color: COLORS.accent, fontSize: 13, marginTop: 2, fontWeight: '600' },
  divider: { height: 1, backgroundColor: COLORS.borderLight, marginHorizontal: 16 },
  scrollArea: { flex: 1, paddingTop: 8 },
  scrollContent: { paddingBottom: 8 },
  itemsContainer: { position: 'relative' },
  gliderTrackNative: {
    position: 'absolute', left: 0, top: 0, bottom: 0,
    width: 1, backgroundColor: 'rgba(250, 250, 248, 0.06)', zIndex: 0,
  },
  gliderNative: {
    position: 'absolute', left: 0, top: 0, width: '100%', overflow: 'hidden',
  },
  gliderLine: {
    position: 'absolute', left: 0, top: 0, bottom: 0, width: 2, borderRadius: 1,
  },
  gliderGlow: {
    position: 'absolute', left: -4, top: '20%', bottom: '20%', width: 10,
    borderRadius: 5, opacity: 0.5,
    shadowOffset: { width: 0, height: 0 }, shadowOpacity: 0.8, shadowRadius: 12, elevation: 8,
  },
  gliderTrail: { position: 'absolute', left: 0, top: 0, bottom: 0, width: 80, borderRadius: 4 },
  section: { marginBottom: 4 },
  sectionLabel: {
    color: COLORS.textMuted, fontSize: 11, fontWeight: '700',
    letterSpacing: 1.2, textTransform: 'uppercase',
    paddingHorizontal: 20, paddingTop: 14, paddingBottom: 8,
  },
  row: {
    flexDirection: 'row', alignItems: 'center', paddingVertical: 10,
    paddingHorizontal: 16, marginHorizontal: 10, borderRadius: RADIUS.lg, zIndex: 1,
  },
  rowActive: { backgroundColor: COLORS.accentMuted },
  iconCircle: {
    width: 38, height: 38, borderRadius: RADIUS.md,
    alignItems: 'center', justifyContent: 'center', marginRight: 12,
  },
  rowText: { flex: 1 },
  rowTitle: { color: COLORS.textPrimary, fontSize: 15, fontWeight: '600', lineHeight: 20 },
  rowTitleActive: { color: COLORS.accent },
  rowDesc: { color: COLORS.textMuted, fontSize: 12, lineHeight: 16, marginTop: 1, fontWeight: '500' },
  sectionDivider: { height: 1, backgroundColor: COLORS.borderLight, marginHorizontal: 20, marginTop: 8 },
  panelFooter: { padding: 16, borderTopWidth: 1, borderTopColor: COLORS.borderLight },
  signOutBtn: {
    flexDirection: 'row', backgroundColor: COLORS.redMuted, borderRadius: RADIUS.lg,
    paddingVertical: 12, alignItems: 'center', justifyContent: 'center', marginBottom: 12, gap: 8,
  },
  signOutIcon: {},
  signOutText: { color: COLORS.red, fontSize: 14, fontWeight: '700' },
  footerText: { color: COLORS.textMuted, fontSize: 12, textAlign: 'center', fontWeight: '500' },
});
