import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { COLORS } from '../../constants/colors';
import { RADIUS, SPACING, SHADOWS, LAYOUT } from '../../constants/theme';
import PressableScale from './PressableScale';

function BackArrowIcon() {
  return (
    <Ionicons name="chevron-back" size={24} color={COLORS.accent} />
  );
}

export default function ScreenHeader({
  title,
  subtitle,
  onBack,
  rightAction,
  rightActionIcon,
  showBack = true,
  transparent = false,
  style,
}) {
  const insets = useSafeAreaInsets();

  return (
    <View style={[styles.container, transparent && styles.transparent, style]}>
      <View style={[styles.content, { paddingTop: Math.max(insets.top + 8, 48) }]}>
        <View style={styles.leftSection}>
          {showBack && (
            <PressableScale
              onPress={onBack}
              style={styles.backBtn}
              accessibilityLabel="Go back"
              accessibilityRole="button"
              accessibilityHint="Navigate to previous screen"
            >
              <BackArrowIcon />
            </PressableScale>
          )}
        </View>

        <View style={styles.titleSection}>
          {title && (
            <Text style={styles.title} numberOfLines={1} accessibilityRole="header">
              {title}
            </Text>
          )}
          {subtitle && (
            <Text style={styles.subtitle} numberOfLines={1}>{subtitle}</Text>
          )}
        </View>

        <View style={styles.rightSection}>
          {rightAction || (
            rightActionIcon && (
              <PressableScale
                onPress={rightAction}
                style={styles.actionBtn}
                accessibilityLabel="Action"
                accessibilityRole="button"
              >
                <Ionicons name={rightActionIcon} size={20} color={COLORS.textPrimary} />
              </PressableScale>
            )
          )}
        </View>
      </View>
      {!transparent && <View style={styles.divider} />}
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
  transparent: {
    backgroundColor: 'transparent',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.md,
    minHeight: 56,
  },
  leftSection: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 44,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  titleSection: {
    flex: 1,
    alignItems: 'center',
  },
  title: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
    marginTop: 2,
    fontWeight: '400',
  },
  rightSection: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 44,
    justifyContent: 'flex-end',
  },
  actionBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.borderLight,
  },
});
