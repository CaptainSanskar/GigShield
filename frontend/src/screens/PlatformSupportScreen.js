import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, Animated,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as Haptics from 'expo-haptics';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS } from '../constants/theme';
import { PLATFORM_CONTENT } from '../data/platformContent';
import { layoutTransition, useFadeIn, useStaggeredEntrance } from '../utils/animations';
import ScreenHeader from '../components/ui/ScreenHeader';
import PressableScale from '../components/ui/PressableScale';
import GradientButton from '../components/ui/GradientButton';
import DisclaimerBanner from '../components/ui/DisclaimerBanner';

export default function PlatformSupportScreen({ navigation }) {
  const [selectedPlatform, setSelectedPlatform] = useState(null);
  const [activeTab, setActiveTab] = useState('deactivation');
  const [lang, setLang] = useState('en');

  const platform = selectedPlatform ? PLATFORM_CONTENT[selectedPlatform] : null;
  const tabs = platform ? Object.keys(platform.sections) : [];
  const activeItems = platform ? platform.sections[activeTab]?.items || [] : [];

  const fadeAnim = useFadeIn(400);
  const staggeredEntrances = useStaggeredEntrance(activeItems.length, 350, 50);

  const generateLetter = (section) => {
    const items = section.items.map((i) => {
      const title = lang === 'hi' && i.title_hi ? i.title_hi : i.title;
      const body = lang === 'hi' && i.body_hi ? i.body_hi : i.body;
      return `${title}: ${body}`;
    }).join('\n');
    navigation.navigate('LetterGenerator', {
      documentAnalysis: items,
      linkedPlatform: selectedPlatform,
    });
  };

  return (
    <View style={styles.container}>
      <ScreenHeader
        title="Platform Support"
        onBack={() => navigation.goBack()}
      />

      {!selectedPlatform ? (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <Animated.View style={[styles.platformPicker, { opacity: fadeAnim }]}>
            <Text style={styles.pickTitle}>
              {lang === 'hi' ? 'Apna Platform Chunein' : 'Select Your Platform'}
            </Text>

            <View style={styles.platformCardsRow}>
              <PressableScale
                style={[styles.platformCard, styles.platformCardSwiggy]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setSelectedPlatform('swiggy');
                  setActiveTab('deactivation');
                }}
                accessibilityLabel="Select Swiggy platform"
                accessibilityRole="button"
                accessibilityHint="Selects Swiggy to view support information"
                hapticType="medium"
              >
                <View style={styles.platformCardInner}>
                  <View style={[styles.platformDot, { backgroundColor: PLATFORM_CONTENT.swiggy.color }]} />
                  <Text style={styles.platformName}>Swiggy</Text>
                  <Text style={styles.platformSubtitle}>Food Delivery</Text>
                </View>
              </PressableScale>

              <PressableScale
                style={[styles.platformCard, styles.platformCardZomato]}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  setSelectedPlatform('zomato');
                  setActiveTab('deactivation');
                }}
                accessibilityLabel="Select Zomato platform"
                accessibilityRole="button"
                accessibilityHint="Selects Zomato to view support information"
                hapticType="medium"
              >
                <View style={styles.platformCardInner}>
                  <View style={[styles.platformDot, { backgroundColor: '#E23744' }]} />
                  <Text style={styles.platformName}>Zomato</Text>
                  <Text style={styles.platformSubtitle}>Food Delivery</Text>
                </View>
              </PressableScale>
            </View>

            <View style={styles.langToggle}>
              <PressableScale
                onPress={() => { Haptics.selectionAsync(); setLang('en'); }}
                accessibilityLabel="Switch to English"
                accessibilityRole="button"
                accessibilityHint="Switches language to English"
                accessibilityState={{ selected: lang === 'en' }}
                hapticType="selection"
                style={[styles.langPill, lang === 'en' && styles.langPillActive]}
              >
                <Text style={[styles.langText, lang === 'en' && styles.langTextActive]}>EN</Text>
              </PressableScale>
              <PressableScale
                onPress={() => { Haptics.selectionAsync(); setLang('hi'); }}
                accessibilityLabel="Switch to Hindi"
                accessibilityRole="button"
                accessibilityHint="Switches language to Hindi"
                accessibilityState={{ selected: lang === 'hi' }}
                hapticType="selection"
                style={[styles.langPill, lang === 'hi' && styles.langPillActive]}
              >
                <Text style={[styles.langText, lang === 'hi' && styles.langTextActive]}>HI</Text>
              </PressableScale>
            </View>
          </Animated.View>
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.platformHeader}>
            <View style={[styles.platformDot, { backgroundColor: platform.color }]} />
            <Text style={styles.platformTitle}>{platform.name}</Text>
            <PressableScale
              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); setSelectedPlatform(null); }}
              accessibilityLabel={lang === 'hi' ? 'Platform badlein' : 'Change platform'}
              accessibilityRole="button"
              accessibilityHint="Returns to platform selection"
              hapticType="light"
            >
              <Ionicons name="swap-horizontal-outline" size={18} color={COLORS.orange} />
            </PressableScale>
          </View>

          <View style={styles.tabRow}>
            {tabs.map((tab) => (
              <PressableScale
                key={tab}
                style={[styles.tab, activeTab === tab && styles.tabActive]}
                onPress={() => {
                  Haptics.selectionAsync();
                  layoutTransition();
                  setActiveTab(tab);
                }}
                accessibilityLabel={`${platform.sections[tab].title} tab`}
                accessibilityRole="button"
                accessibilityHint={`Switches to ${tab} section`}
                accessibilityState={{ selected: activeTab === tab }}
                hapticType="selection"
              >
                <Text style={[styles.tabText, activeTab === tab && styles.tabTextActive]}>
                  {platform.sections[activeTab === tab ? tab : tab].title}
                </Text>
              </PressableScale>
            ))}
          </View>

          {activeItems.length > 0 && (
            <View>
              {activeItems.map((item, idx) => {
                const title = lang === 'hi' && item.title_hi ? item.title_hi : item.title;
                const body = lang === 'hi' && item.body_hi ? item.body_hi : item.body;
                const entrance = staggeredEntrances[idx];
                return (
                  <Animated.View
                    key={idx}
                    style={[
                      styles.infoCard,
                      {
                        opacity: entrance?.opacity || 1,
                        transform: [{ translateY: entrance?.translateY || 0 }],
                      },
                    ]}
                  >
                    <Text style={styles.cardTitle}>{title}</Text>
                    <Text style={styles.cardBody}>{body}</Text>
                    <Text style={styles.lastVerified}>Last verified: {item.last_verified_date}</Text>
                  </Animated.View>
                );
              })}
              <GradientButton
                title={lang === 'hi' ? 'Iske liye Patra Likhein' : 'Generate Letter'}
                onPress={() => {
                  Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium);
                  generateLetter(platform.sections[activeTab]);
                }}
                variant="primary"
                full
                style={styles.generateBtn}
                accessibilityLabel="Generate letter for this section"
              />
            </View>
          )}

          <DisclaimerBanner
            text="This is Legal Advice, check the app's policy page or talk to a lawyer"
            variant="warning"
            style={styles.disclaimer}
          />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scroll: {
    flex: 1,
    paddingTop: 100,
  },
  scrollContent: {
    paddingBottom: 40,
    paddingHorizontal: SPACING.lg,
  },

  // Platform picker (no platform selected)
  platformPicker: {
    alignItems: 'center',
    paddingTop: SPACING['3xl'],
  },
  pickTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    marginBottom: SPACING['2xl'],
    letterSpacing: 0.3,
  },
  platformCardsRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: SPACING.xl,
  },
  platformCard: {
    flex: 1,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.xl,
    borderWidth: 2,
    ...SHADOWS.sm,
  },
  platformCardSwiggy: {
    borderColor: '#FC8019',
  },
  platformCardZomato: {
    borderColor: '#3B82F6',
  },
  platformCardInner: {
    alignItems: 'center',
  },
  platformDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    marginBottom: 10,
  },
  platformName: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '800',
    marginBottom: 4,
  },
  platformSubtitle: {
    color: COLORS.textSecondary,
    fontSize: 12,
  },

  // Language toggle pills
  langToggle: {
    flexDirection: 'row',
    gap: 8,
  },
  langPill: {
    paddingHorizontal: 18,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  langPillActive: {
    backgroundColor: COLORS.orange,
    borderColor: COLORS.orange,
  },
  langText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  langTextActive: {
    color: COLORS.white,
  },

  // Platform selected header
  platformHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: SPACING.lg,
  },
  platformTitle: {
    color: COLORS.textPrimary,
    fontSize: 18,
    fontWeight: '700',
    flex: 1,
  },

  // Tab navigation pills
  tabRow: {
    flexDirection: 'row',
    marginBottom: SPACING.lg,
    gap: 8,
    flexWrap: 'wrap',
  },
  tab: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.full,
    backgroundColor: COLORS.surfaceLight,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  tabActive: {
    backgroundColor: COLORS.darkSection,
    borderColor: COLORS.darkSection,
  },
  tabText: {
    color: COLORS.textSecondary,
    fontSize: 12,
    fontWeight: '600',
  },
  tabTextActive: {
    color: COLORS.white,
  },

  // Content cards
  infoCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.xl,
    padding: SPACING.lg,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: COLORS.borderLight,
    ...SHADOWS.sm,
  },
  cardTitle: {
    color: COLORS.textPrimary,
    fontSize: 15,
    fontWeight: '600',
    marginBottom: SPACING.sm,
  },
  cardBody: {
    color: COLORS.textSecondary,
    fontSize: 13,
    lineHeight: 19,
    marginBottom: SPACING.sm,
  },
  lastVerified: {
    color: COLORS.textMuted,
    fontSize: 12,
  },

  // Generate letter button
  generateBtn: {
    marginTop: 8,
  },

  // Disclaimer
  disclaimer: {
    marginTop: SPACING.xl,
  },
});