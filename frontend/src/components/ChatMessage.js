import React, { useEffect, useRef } from 'react';
import { View, Text, Image, StyleSheet, Animated, Pressable } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../constants/theme';

const ICON = require('../../assets/icon.png');

function DoubleCheck() {
  return (
    <Ionicons
      name="checkmark-done"
      size={14}
      color="rgba(255,255,255,0.8)"
      style={{ marginLeft: 4 }}
    />
  );
}

function stripMarkdown(text) {
  if (!text) return text;
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/\*(.+?)\*/g, '$1')
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/^[-*]\s+/gm, '')
    .replace(/^\d+\.\s+/gm, '')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

const SOURCE_LABELS = {
  document: { label: 'Uploaded Document', icon: 'document-text', color: '#F59E0B' },
  policy: { label: 'Policy Documents', icon: 'document-text', color: '#10B981' },
  internet: { label: 'Internet Search', icon: 'globe', color: '#3B82F6' },
  not_found: { label: 'No Source', icon: 'help-circle', color: '#6B7280' },
  error: { label: 'Error', icon: 'alert-circle', color: '#EF4444' },
};

export default React.memo(function ChatMessage({
  type,
  text,
  time,
  image,
  sourceType,
  sources,
  index = 0,
}) {
  const isUser = type === 'user';
  const displayText = isUser ? text : stripMarkdown(text);
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const slideAnim = useRef(new Animated.Value(isUser ? 20 : -20)).current;

  useEffect(() => {
    // Cap the stagger so long histories don't cascade for seconds — the
    // newest message is always visible almost immediately.
    const delay = Math.min(index, 3) * 60;
    Animated.parallel([
      Animated.timing(fadeAnim, {
        toValue: 1,
        duration: 300,
        delay,
        useNativeDriver: true,
      }),
      Animated.timing(slideAnim, {
        toValue: 0,
        duration: 300,
        delay,
        useNativeDriver: true,
      }),
    ]).start();
  }, []);

  return (
    <Animated.View
      style={[
        styles.row,
        isUser && styles.rowUser,
        { opacity: fadeAnim, transform: [{ translateX: slideAnim }] },
      ]}
    >
      {!isUser && (
        <View style={styles.avatarOuter}>
          <Image source={ICON} style={styles.avatarIcon} resizeMode="contain" />
        </View>
      )}

      <View style={[styles.column, isUser && styles.columnUser]}>
        {image && image.uri && (
          <View style={[styles.imageContainer, isUser && styles.imageContainerUser]}>
            <Image
              source={{ uri: image.uri }}
              style={styles.image}
              resizeMode="cover"
              accessibilityLabel="Attached image"
            />
          </View>
        )}

        <View
          style={[styles.bubble, isUser ? styles.bubbleUser : styles.bubbleAI]}
          accessibilityLabel={isUser ? `You said: ${text}` : `AI said: ${displayText}`}
          accessibilityRole="text"
        >
          <Text style={[styles.text, isUser && styles.textUser]}>{displayText}</Text>
          <View style={[styles.meta, isUser && styles.metaUser]}>
            <Text style={[styles.time, isUser && styles.timeUser]}>{time}</Text>
            {isUser && <DoubleCheck />}
          </View>
        </View>

        {!isUser && sourceType && (
          <View style={styles.sourceContainer}>
            <View
              style={[
                styles.sourceBadge,
                { backgroundColor: (SOURCE_LABELS[sourceType]?.color || '#6B7280') + '20' },
              ]}
            >
              <Ionicons
                name={SOURCE_LABELS[sourceType]?.icon || 'help-circle'}
                size={12}
                color={SOURCE_LABELS[sourceType]?.color || '#6B7280'}
              />
              <Text
                style={[
                  styles.sourceLabel,
                  { color: SOURCE_LABELS[sourceType]?.color || '#6B7280' },
                ]}
              >
                {SOURCE_LABELS[sourceType]?.label || 'Unknown'}
              </Text>
            </View>
            {sources && sources.length > 0 && sourceType === 'policy' && (
              <View style={styles.sourceChips}>
                {sources.slice(0, 3).map((s, si) => (
                  <View key={si} style={styles.sourceChip}>
                    <Text style={styles.sourceChipText} numberOfLines={1}>
                      {s.name}
                      {s.pages && s.pages.length > 0 ? ` · p.${s.pages.join(', p.')}` : ''}
                    </Text>
                  </View>
                ))}
              </View>
            )}
          </View>
        )}
      </View>
    </Animated.View>
  );
});

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    marginBottom: 16,
    paddingHorizontal: 16,
    gap: 8,
  },
  rowUser: {
    justifyContent: 'flex-end',
  },
  column: {
    maxWidth: '82%',
    gap: 4,
  },
  columnUser: {
    alignItems: 'flex-end',
  },
  bubble: {
    borderRadius: 20,
    paddingHorizontal: 18,
    paddingVertical: 14,
  },
  bubbleAI: {
    backgroundColor: COLORS.aiBubble,
    borderBottomLeftRadius: 6,
    ...SHADOWS.sm,
    borderWidth: 1,
    borderColor: COLORS.aiBubbleBorder,
    borderLeftWidth: 3,
    borderLeftColor: COLORS.accent,
  },
  bubbleUser: {
    backgroundColor: COLORS.userBubble,
    borderBottomRightRadius: 6,
    ...SHADOWS.glowAccent,
  },
  imageContainer: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.1)',
    backgroundColor: COLORS.surface,
  },
  imageContainerUser: {
    borderColor: 'rgba(249,115,22,0.3)',
  },
  image: {
    width: 200,
    height: 150,
    borderRadius: 16,
  },
  text: {
    color: COLORS.textPrimary,
    fontSize: 15.5,
    lineHeight: 24,
    letterSpacing: 0.1,
  },
  textUser: {
    color: COLORS.white,
    fontWeight: '500',
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 6,
  },
  metaUser: {
    justifyContent: 'flex-end',
  },
  time: {
    fontSize: 11,
    color: COLORS.textMuted,
    fontWeight: '500',
  },
  timeUser: {
    color: 'rgba(255,255,255,0.7)',
  },
  avatarOuter: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1.5,
    borderColor: COLORS.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    backgroundColor: COLORS.surfaceLight,
  },
  avatarIcon: {
    width: 32,
    height: 32,
    borderRadius: 16,
  },
  sourceContainer: {
    marginTop: 4,
    gap: 4,
  },
  sourceBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    alignSelf: 'flex-start',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 4,
  },
  sourceLabel: {
    fontSize: 10,
    fontWeight: '600',
    letterSpacing: 0.3,
  },
  sourceChips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 4,
  },
  sourceChip: {
    backgroundColor: 'rgba(255,255,255,0.06)',
    borderRadius: 8,
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.08)',
  },
  sourceChipText: {
    fontSize: 9,
    color: COLORS.textMuted,
    fontWeight: '500',
    maxWidth: 120,
  },
});
