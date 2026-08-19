import React, { useCallback, useRef } from 'react';
import { Animated, TouchableOpacity, Text, StyleSheet, ActivityIndicator, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../../constants/theme';

// Built on the RN Animated core so the app doesn't need react-native-reanimated
// just for this one press-scale effect.
const AnimatedTouchable = Animated.createAnimatedComponent(TouchableOpacity);

export default function GradientButton({
  title,
  onPress,
  variant = 'primary',    // 'primary' | 'secondary' | 'outline' | 'danger'
  size = 'md',
  loading = false,
  disabled = false,
  icon,
  style,
  textStyle,
  full = false,
}) {
  const scale = useRef(new Animated.Value(1)).current;

  const handlePressIn = useCallback(() => {
    Animated.spring(scale, {
      toValue: 0.97,
      damping: 28,
      stiffness: 400,
      useNativeDriver: true,
    }).start();
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
  }, [scale]);

  const handlePressOut = useCallback(() => {
    Animated.spring(scale, {
      toValue: 1,
      damping: 28,
      stiffness: 400,
      useNativeDriver: true,
    }).start();
  }, [scale]);

  const handlePress = useCallback(() => {
    if (!loading && !disabled) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      onPress?.();
    }
  }, [loading, disabled, onPress]);

  const sizeStyles = {
    sm: { paddingVertical: 10, paddingHorizontal: 16, fontSize: 13 },
    md: { paddingVertical: 14, paddingHorizontal: 24, fontSize: 15 },
    lg: { paddingVertical: 16, paddingHorizontal: 32, fontSize: 16 },
  };

  // Collapsed variant system — spec says one primary accent, no decorative gradients
  const gradientColors = {
    primary: [COLORS.accent, COLORS.accent], // solid accent; glow is the interaction moment
    secondary: [COLORS.surfaceLight, COLORS.surfaceLighter],
    outline: ['transparent', 'transparent'],
    danger: [COLORS.danger, COLORS.redDark],
  };

  const getShadow = () => {
    if (variant === 'primary') return SHADOWS.glowAccent;
    if (variant === 'danger') return SHADOWS.glowRed;
    if (variant === 'secondary') return SHADOWS['1'];
    return null;
  };

  const getTextColor = () => {
    if (variant === 'outline') return COLORS.textPrimary;
    return COLORS.white;
  };

  return (
    <AnimatedTouchable
      onPress={handlePress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={loading || disabled}
      activeOpacity={0.9}
      style={[{ transform: [{ scale }] }, disabled && styles.disabled, full && styles.full, style]}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ disabled: loading || disabled, busy: loading }}
    >
      <LinearGradient
        colors={gradientColors[variant] || gradientColors.primary}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={[
          styles.gradient,
          sizeStyles[size],
          variant === 'outline' && styles.outlineBorder,
          getShadow(),
          full && styles.fullGradient,
        ]}
      >
        {loading ? (
          <ActivityIndicator color={getTextColor()} size="small" />
        ) : (
          <View style={styles.content}>
            {icon && <View style={styles.iconWrapper}>{icon}</View>}
            <Text style={[
              styles.text,
              { fontSize: sizeStyles[size].fontSize },
              textStyle,
            ]}>
              {title}
            </Text>
          </View>
        )}
      </LinearGradient>
    </AnimatedTouchable>
  );
}

const styles = StyleSheet.create({
  gradient: {
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
    shadowOffset: { width: 0, height: 4 },
  },
  full: {
    width: '100%',
  },
  fullGradient: {
    width: '100%',
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapper: {
    marginRight: SPACING.sm,
  },
  text: {
    fontWeight: '700',
    letterSpacing: 0.6,
    textTransform: 'uppercase',
  },
  disabled: {
    opacity: 0.5,
  },
  outlineBorder: {
    borderWidth: 1.5,
    borderColor: COLORS.borderStrong,
    backgroundColor: 'transparent',
  },
});
