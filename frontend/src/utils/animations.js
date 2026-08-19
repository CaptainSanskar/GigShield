import { Animated, LayoutAnimation, UIManager, Platform, AccessibilityInfo } from 'react-native';
import { useEffect, useRef, useState } from 'react';

if (Platform.OS === 'android') {
  UIManager.setLayoutAnimationEnabledExperimental?.(true);
}

export const DURATION = {
  fast: 150,
  normal: 250,
  slow: 350,
  entrance: 300,
  exit: 200,
};

export const SPRING = {
  default: { damping: 15, stiffness: 150 },
  gentle: { damping: 20, stiffness: 120 },
  bouncy: { damping: 12, stiffness: 200 },
  smooth: { damping: 25, stiffness: 100 },
};

export const STAGGER = {
  item: 50,
  list: 30,
};

export function useReducedMotion() {
  const [reducedMotion, setReducedMotion] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReducedMotion);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReducedMotion);
    return () => sub?.remove?.();
  }, []);
  return reducedMotion;
}

export function useFadeIn(duration = DURATION.entrance, delay = 0, skipAnimations = false) {
  const opacity = useRef(new Animated.Value(skipAnimations ? 1 : 0)).current;
  useEffect(() => {
    if (skipAnimations) return;
    Animated.timing(opacity, {
      toValue: 1,
      duration,
      delay,
      useNativeDriver: true,
    }).start();
  }, []);
  return opacity;
}

export function useSlideUp(distance = 20, duration = DURATION.entrance, delay = 0, skipAnimations = false) {
  const translateY = useRef(new Animated.Value(skipAnimations ? 0 : distance)).current;
  const opacity = useRef(new Animated.Value(skipAnimations ? 1 : 0)).current;
  useEffect(() => {
    if (skipAnimations) return;
    Animated.parallel([
      Animated.timing(translateY, {
        toValue: 0,
        duration,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(opacity, {
        toValue: 1,
        duration,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);
  return { translateY, opacity };
}

export function useStaggeredEntrance(count, itemDuration = DURATION.entrance, staggerMs = STAGGER.item, skipAnimations = false) {
  const animations = useRef(
    Array.from({ length: count }, () => ({
      opacity: new Animated.Value(skipAnimations ? 1 : 0),
      translateY: new Animated.Value(skipAnimations ? 0 : 15),
    }))
  ).current;

  useEffect(() => {
    if (skipAnimations) return;
    Animated.parallel(
      animations.map((anim, i) =>
        Animated.parallel([
          Animated.timing(anim.opacity, {
            toValue: 1,
            duration: itemDuration,
            delay: i * staggerMs,
            useNativeDriver: true,
          }),
          Animated.timing(anim.translateY, {
            toValue: 0,
            duration: itemDuration,
            delay: i * staggerMs,
            useNativeDriver: true,
          }),
        ])
      )
    ).start();
  }, [count]);

  return animations;
}

export function useLoop(duration = 1200) {
  const value = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(value, { toValue: 1, duration, useNativeDriver: true }),
        Animated.timing(value, { toValue: 0, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return value;
}

export function usePulse(min = 0.8, max = 1.2, duration = 800) {
  const scale = useRef(new Animated.Value(1)).current;
  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(scale, { toValue: max, duration, useNativeDriver: true }),
        Animated.timing(scale, { toValue: min, duration, useNativeDriver: true }),
      ])
    ).start();
  }, []);
  return scale;
}

export function layoutTransition(duration = DURATION.normal) {
  return LayoutAnimation.configureNext(
    LayoutAnimation.create(
      duration,
      LayoutAnimation.Types.easeInEaseOut,
      LayoutAnimation.Properties.opacity
    )
  );
}

export function layoutTransitionSpring() {
  return LayoutAnimation.configureNext(LayoutAnimation.Presets.spring);
}

export function createStaggeredStyle(index, entrance, staggerMs = STAGGER.item) {
  return {
    opacity: entrance?.opacity || new Animated.Value(1),
    transform: [{ translateY: entrance?.translateY || new Animated.Value(0) }],
  };
}
