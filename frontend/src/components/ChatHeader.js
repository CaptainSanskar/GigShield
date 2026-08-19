import React, { useRef, useEffect } from 'react';
import { View, Text, Image, StyleSheet, Platform, Animated } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS, FONT_FAMILIES } from '../constants/theme';
import PressableScale from './ui/PressableScale';

const ICON = require('../../assets/icon.png');

const HISTORY_TOGGLE_CSS = `
.history-toggle-btn {
  width: 40px;
  height: 40px;
  border-radius: 20px;
  background: rgba(20, 20, 20, 1);
  border: 1px solid rgba(250, 250, 248, 0.08);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.24s cubic-bezier(0.65, 1.35, 0.5, 1),
              background 0.2s ease,
              box-shadow 0.2s ease;
  position: relative;
  overflow: hidden;
}
.history-toggle-btn::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(circle at 50% 50%, rgba(246, 59, 5, 0.0) 0%, rgba(246, 59, 5, 0.0) 100%);
  transition: background 0.24s cubic-bezier(0.65, 1.35, 0.5, 1);
}
.history-toggle-btn:hover {
  transform: scale(1.08);
  border-color: rgba(246, 59, 5, 0.3);
  box-shadow: 0 0 16px rgba(246, 59, 5, 0.2);
}
.history-toggle-btn:hover::before {
  background: radial-gradient(circle at 50% 50%, rgba(246, 59, 5, 0.15) 0%, rgba(246, 59, 5, 0.0) 70%);
}
.history-toggle-btn:active {
  transform: scale(0.92);
}
.history-toggle-btn.open {
  border-color: rgba(246, 59, 5, 0.4);
  box-shadow: 0 0 20px rgba(246, 59, 5, 0.3);
}
.history-toggle-btn.open::before {
  background: radial-gradient(circle at 50% 50%, rgba(246, 59, 5, 0.2) 0%, rgba(246, 59, 5, 0.0) 70%);
}
.history-toggle-icon {
  transition: transform 0.24s cubic-bezier(0.65, 1.35, 0.5, 1);
  color: rgba(250, 250, 248, 0.85);
  display: flex;
  align-items: center;
  justify-content: center;
}
.history-toggle-btn.open .history-toggle-icon {
  transform: rotate(180deg);
  color: #F63B05;
}
.history-toggle-knob {
  position: absolute;
  bottom: 3px;
  left: 50%;
  transform: translateX(-50%);
  width: 4px;
  height: 4px;
  border-radius: 50%;
  background: rgba(250, 250, 248, 0.2);
  transition: background 0.24s cubic-bezier(0.65, 1.35, 0.5, 1),
              transform 0.24s cubic-bezier(0.65, 1.35, 0.5, 1),
              opacity 0.2s ease;
  opacity: 0;
}
.history-toggle-btn.open .history-toggle-knob {
  background: #F63B05;
  opacity: 1;
  transform: translateX(-50%) scale(1.2);
}
`;

const HAMBURGER_CSS = `
.hamburger-icon { cursor: pointer; display: flex; align-items: center; justify-content: center; }
.hamburger-icon svg {
  height: 24px;
  width: 24px;
  transition: transform 600ms cubic-bezier(0.4, 0, 0.2, 1);
}
.hamburger-icon .line {
  fill: none;
  stroke-linecap: round;
  stroke-linejoin: round;
  stroke-width: 3;
  transition: stroke-dasharray 600ms cubic-bezier(0.4, 0, 0.2, 1),
              stroke-dashoffset 600ms cubic-bezier(0.4, 0, 0.2, 1);
}
.hamburger-icon .line-top-bottom { stroke-dasharray: 12 63; }
.hamburger-icon.open svg { transform: rotate(-45deg); }
.hamburger-icon.open .line-top-bottom { stroke-dasharray: 20 300; stroke-dashoffset: -32.42; }
`;

function WebHamburgerIcon({ isOpen, color }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: HAMBURGER_CSS }} />
      <div className={`hamburger-icon${isOpen ? ' open' : ''}`}>
        <svg viewBox="0 0 32 32">
          <path
            d="M27 10 13 10C10.8 10 9 8.2 9 6 9 3.5 10.8 2 13 2 15.2 2 17 3.8 17 6L17 26C17 28.2 18.8 30 21 30 23.2 30 25 28.2 25 26 25 23.8 23.2 22 21 22L7 22"
            className="line line-top-bottom"
            stroke={color}
          />
          <path d="M7 16 27 16" className="line" stroke={color} />
        </svg>
      </div>
    </>
  );
}

function NativeHamburgerIcon({ isOpen, color }) {
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const midOpacity = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(rotateAnim, {
        toValue: isOpen ? 1 : 0,
        duration: 300,
        useNativeDriver: true,
      }),
      Animated.timing(midOpacity, {
        toValue: isOpen ? 0 : 1,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOpen]);

  const topRotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '45deg'],
  });
  const bottomRotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '-45deg'],
  });
  const topY = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: [0, 6] });
  const bottomY = rotateAnim.interpolate({ inputRange: [0, 1], outputRange: [0, -6] });

  return (
    <View style={{ width: 24, height: 24, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          width: 20, height: 2.5, backgroundColor: color, borderRadius: 1.5,
          transform: [{ rotate: topRotation }, { translateY: topY }],
          position: 'absolute', top: 5,
        }}
      />
      <Animated.View
        style={{
          width: 20, height: 2.5, backgroundColor: color, borderRadius: 1.5,
          opacity: midOpacity,
          position: 'absolute', top: 11,
        }}
      />
      <Animated.View
        style={{
          width: 20, height: 2.5, backgroundColor: color, borderRadius: 1.5,
          transform: [{ rotate: bottomRotation }, { translateY: bottomY }],
          position: 'absolute', top: 17,
        }}
      />
    </View>
  );
}

function HamburgerIcon({ isOpen, color }) {
  if (Platform.OS === 'web') {
    return <WebHamburgerIcon isOpen={isOpen} color={color} />;
  }
  return <NativeHamburgerIcon isOpen={isOpen} color={color} />;
}

function WebHistoryIcon({ isOpen }) {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: HISTORY_TOGGLE_CSS }} />
      <div className={`history-toggle-btn${isOpen ? ' open' : ''}`}>
        <div className="history-toggle-icon">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
            <path d="M3 3v5h5" />
            <path d="M12 7v5l4 2" />
          </svg>
        </div>
        <div className="history-toggle-knob" />
      </div>
    </>
  );
}

function NativeHistoryIcon({ isOpen }) {
  const rotateAnim = useRef(new Animated.Value(0)).current;
  const glowOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.spring(rotateAnim, {
        toValue: isOpen ? 1 : 0,
        damping: 12,
        stiffness: 200,
        useNativeDriver: true,
      }),
      Animated.timing(glowOpacity, {
        toValue: isOpen ? 1 : 0,
        duration: 200,
        useNativeDriver: true,
      }),
    ]).start();
  }, [isOpen]);

  const rotation = rotateAnim.interpolate({
    inputRange: [0, 1],
    outputRange: ['0deg', '180deg'],
  });

  return (
    <View style={{ width: 44, height: 44, alignItems: 'center', justifyContent: 'center' }}>
      <Animated.View
        style={{
          position: 'absolute',
          width: 40,
          height: 40,
          borderRadius: 20,
          backgroundColor: isOpen ? 'rgba(246, 59, 5, 0.15)' : 'transparent',
          borderWidth: 1,
          borderColor: isOpen ? 'rgba(246, 59, 5, 0.3)' : 'rgba(250, 250, 248, 0.08)',
        }}
      />
      <Animated.View style={{ transform: [{ rotate: rotation }] }}>
        <Ionicons
          name="time-outline"
          size={20}
          color={isOpen ? COLORS.accent : COLORS.textPrimary}
        />
      </Animated.View>
    </View>
  );
}

function HistoryIcon({ isOpen }) {
  if (Platform.OS === 'web') {
    return <WebHistoryIcon isOpen={isOpen} />;
  }
  return <NativeHistoryIcon isOpen={isOpen} />;
}

export default function ChatHeader({ onBack, onMenu, menuOpen, onHistoryPress, historyOpen }) {
  const insets = useSafeAreaInsets();

  return (
    <View style={styles.container}>
      <View style={[styles.content, { paddingTop: Math.max(insets.top + 2, 44) }]}>
        <PressableScale
          onPress={onBack}
          style={styles.backBtn}
          accessibilityLabel="Go back"
          accessibilityRole="button"
        >
          <Ionicons name="chevron-back" size={24} color={COLORS.textPrimary} />
        </PressableScale>

        <View style={styles.avatarWrap}>
          <View style={styles.avatarOuter}>
            <Image source={ICON} style={styles.avatarIcon} resizeMode="contain" accessibilityLabel="Legal Assistant avatar" />
          </View>
          <View style={styles.onlineDot} />
        </View>

        <View style={styles.info}>
          <Text style={styles.title} numberOfLines={1} accessibilityRole="header">Legal Assistant</Text>
          <View style={styles.statusRow}>
            <View style={styles.statusDot} />
            <Text style={styles.status}>Online</Text>
            <Text style={styles.statusSep}>•</Text>
            <Text style={styles.statusGray}>Legal Advisory</Text>
          </View>
        </View>

        <View style={styles.rightBtns}>
          <PressableScale
            onPress={onHistoryPress}
            style={styles.historyBtn}
            accessibilityLabel="Chat history"
            accessibilityRole="button"
            accessibilityHint="Opens chat history"
          >
            <HistoryIcon isOpen={historyOpen} />
          </PressableScale>

          <PressableScale
            onPress={onMenu}
            style={styles.menuBtn}
            accessibilityLabel={menuOpen ? 'Close menu' : 'Open menu'}
            accessibilityRole="button"
            accessibilityHint="Opens the navigation menu"
          >
            <HamburgerIcon isOpen={menuOpen} color={COLORS.textPrimary} />
          </PressableScale>
        </View>
      </View>
      <View style={styles.divider} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    zIndex: 100,
    backgroundColor: COLORS.background,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.md,
    paddingBottom: SPACING.sm,
  },
  backBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: SPACING.sm,
  },
  avatarWrap: {
    position: 'relative',
    marginRight: 10,
  },
  avatarOuter: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 2,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    ...SHADOWS.glowAccent,
  },
  avatarIcon: {
    width: 40,
    height: 40,
    borderRadius: 20,
  },
  onlineDot: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 12,
    height: 12,
    borderRadius: 6,
    backgroundColor: COLORS.green,
    borderWidth: 2,
    borderColor: COLORS.surface,
  },
  info: {
    flex: 1,
  },
  title: {
    color: COLORS.textPrimary,
    fontFamily: FONT_FAMILIES.heading,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  statusRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 2,
  },
  statusDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: COLORS.green,
    marginRight: 4,
  },
  status: {
    color: COLORS.green,
    fontSize: 12,
    fontWeight: '600',
  },
  statusSep: {
    color: COLORS.textMuted,
    fontSize: 12,
    marginHorizontal: 4,
  },
  statusGray: {
    color: COLORS.textMuted,
    fontSize: 12,
    fontWeight: '500',
  },
  rightBtns: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  historyBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  menuBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
});
