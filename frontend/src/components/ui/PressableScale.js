import React, { useRef } from 'react';
import { Animated, Pressable, Platform } from 'react-native';
import * as Haptics from 'expo-haptics';

const AnimatedPressable = Animated.createAnimatedComponent(Pressable);

export default function PressableScale({
  children,
  onPress,
  onLongPress,
  onPressIn,
  onPressOut,
  delayLongPress,
  scaleTo = 0.97,
  hapticType = 'light',
  disabled = false,
  style,
  accessibilityLabel,
  accessibilityRole = 'button',
  accessibilityHint,
  accessibilityState,
  testID,
}) {
  const scaleAnim = useRef(new Animated.Value(1)).current;
  const opacityAnim = useRef(new Animated.Value(1)).current;

  const handlePressIn = (e) => {
    if (disabled) return;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: scaleTo,
        useNativeDriver: true,
        damping: 15,
        stiffness: 300,
      }),
      Animated.timing(opacityAnim, {
        toValue: 0.85,
        duration: 100,
        useNativeDriver: true,
      }),
    ]).start();

    if (hapticType && Platform.OS !== 'web') {
      const hapticMap = {
        light: Haptics.ImpactFeedbackStyle.Light,
        medium: Haptics.ImpactFeedbackStyle.Medium,
        heavy: Haptics.ImpactFeedbackStyle.Heavy,
        selection: null,
      };
      if (hapticType === 'selection') {
        Haptics.selectionAsync();
      } else if (hapticMap[hapticType]) {
        Haptics.impactAsync(hapticMap[hapticType]);
      }
    }

    onPressIn?.(e);
  };

  const handlePressOut = (e) => {
    if (disabled) return;
    Animated.parallel([
      Animated.spring(scaleAnim, {
        toValue: 1,
        useNativeDriver: true,
        damping: 15,
        stiffness: 300,
      }),
      Animated.timing(opacityAnim, {
        toValue: 1,
        duration: 150,
        useNativeDriver: true,
      }),
    ]).start();

    onPressOut?.(e);
  };

  const handlePress = (e) => {
    if (disabled) return;
    onPress?.(e);
  };

  const handleLongPress = (e) => {
    if (disabled) return;
    onLongPress?.(e);
  };

  return (
    <AnimatedPressable
      onPress={handlePress}
      onLongPress={handleLongPress}
      delayLongPress={delayLongPress}
      onPressIn={handlePressIn}
      onPressOut={handlePressOut}
      disabled={disabled}
      testID={testID}
      accessibilityLabel={accessibilityLabel}
      accessibilityRole={accessibilityRole}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled, ...accessibilityState }}
      style={[
        { transform: [{ scale: scaleAnim }], opacity: opacityAnim },
        disabled && { opacity: 0.5 },
        style,
      ]}
    >
      {children}
    </AnimatedPressable>
  );
}
