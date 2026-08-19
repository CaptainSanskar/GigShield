import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../../constants/colors';
import { RADIUS, SPACING } from '../../constants/theme';

export default function DisclaimerBanner({
  text = 'AI-generated content. Verify with a legal professional.',
  variant = 'default',
  style,
}) {
  const variants = {
    default: {
      bg: COLORS.surfaceLight,
      border: COLORS.border,
      text: COLORS.textSecondary,
      icon: 'shield-checkmark-outline',
      iconColor: COLORS.textSecondary,
    },
    warning: {
      bg: COLORS.orangeMuted,
      border: 'rgba(249,115,22,0.2)',
      text: COLORS.orangeDark,
      icon: 'alert-circle-outline',
      iconColor: COLORS.orange,
    },
    info: {
      bg: COLORS.blueMuted,
      border: 'rgba(59,130,246,0.2)',
      text: COLORS.blueDark,
      icon: 'information-circle-outline',
      iconColor: COLORS.blue,
    },
    danger: {
      bg: COLORS.redMuted,
      border: 'rgba(239,68,68,0.2)',
      text: COLORS.redDark,
      icon: 'warning-outline',
      iconColor: COLORS.red,
    },
  };

  const v = variants[variant] || variants.default;

  return (
    <View style={[styles.container, { backgroundColor: v.bg, borderColor: v.border }, style]}>
      <Ionicons name={v.icon} size={16} color={v.iconColor} style={styles.icon} />
      <Text style={[styles.text, { color: v.text }]}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    marginHorizontal: 20,
  },
  icon: {
    marginRight: SPACING.sm,
    marginTop: 1,
  },
  text: {
    flex: 1,
    fontSize: 12,
    lineHeight: 17,
    fontWeight: '500',
  },
});
