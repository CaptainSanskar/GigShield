import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { SPACING, FONT_FAMILIES } from '../../constants/theme';
import PressableScale from './PressableScale';

export default function SectionHeader({
  title,
  subtitle,
  actionLabel,
  actionIcon,
  onAction,
  style,
}) {
  return (
    <View style={[styles.container, style]}>
      <View style={styles.textSection}>
        <Text style={styles.title}>{title}</Text>
        {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
      </View>
      {onAction && (
        <PressableScale
          onPress={onAction}
          style={styles.actionBtn}
          accessibilityLabel={actionLabel || 'View all'}
          accessibilityRole="button"
        >
          <Text style={styles.actionText}>{actionLabel || 'View all'}</Text>
          {actionIcon && (
            <Ionicons
              name={actionIcon || 'chevron-forward'}
              size={16}
              color={COLORS.accent}
              style={{ marginLeft: 4 }}
            />
          )}
        </PressableScale>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SPACING.xl,
    paddingVertical: SPACING.md,
  },
  textSection: {
    flex: 1,
  },
  title: {
    color: COLORS.textPrimary,
    fontFamily: FONT_FAMILIES.heading,
    fontSize: 26,
    fontWeight: '700',
    letterSpacing: -0.01,
  },
  subtitle: {
    color: COLORS.textSecondary,
    fontFamily: FONT_FAMILIES.body,
    fontSize: 13,
    marginTop: 2,
    fontWeight: '400',
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 6,
    paddingHorizontal: 12,
    borderRadius: 20,
    backgroundColor: COLORS.surfaceLight,
  },
  actionText: {
    color: COLORS.accent,
    fontSize: 13,
    fontWeight: '600',
  },
});