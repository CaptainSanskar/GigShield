import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import NetInfo from '@react-native-community/netinfo';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING } from '../constants/theme';

export default function OfflineBanner() {
  const [isOffline, setIsOffline] = useState(false);

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener((state) => {
      // isConnected === null means "unknown" — don't cry wolf.
      setIsOffline(state.isConnected === false);
    });
    return () => unsubscribe();
  }, []);

  if (!isOffline) return null;

  return (
    <View style={styles.banner} accessibilityLabel="Offline warning" accessible={true}>
      <Ionicons name="cloud-offline-outline" size={16} color={COLORS.white} style={styles.icon} />
      <Text style={styles.text} accessibilityRole="text">No internet connection. Some features may be unavailable.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  banner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: COLORS.orangeDark,
    paddingVertical: 8,
    paddingHorizontal: 16,
    gap: 8,
  },
  icon: {},
  text: {
    color: COLORS.white,
    fontSize: 12,
    fontWeight: '600',
    textAlign: 'center',
  },
});