import React, { useState } from 'react';
import {
  View, Text, StyleSheet, ScrollView, TextInput, LayoutAnimation,
  useWindowDimensions,
} from 'react-native';
import Svg, { Path, Circle } from 'react-native-svg';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import { RIGHTS_CONTENT } from '../data/rightsContent';
import PressableScale from '../components/ui/PressableScale';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

const COL = {
  bg: '#090909',
  cardBg: '#131313',
  cardBorder: 'rgba(255, 255, 255, 0.06)',
  textPrimary: '#f5f5f5',
  textSecondary: '#8f8f95',
  textMuted: 'rgba(143, 143, 149, 0.7)',
  orange: '#ff7a1a',
  green: '#2fd66b',
  red: '#ff4d5e',
  purple: '#a06bf0',
  blue: '#3d8bff',
};

const CARD_META = [
  { color: '#ff7a1a', iconBg: 'rgba(255, 122, 26, 0.16)', desc: 'Learn about unfair deactivation and your options.' },
  { color: '#2fd66b', iconBg: 'rgba(47, 214, 107, 0.14)', desc: 'Know your rights regarding payments and wages.' },
  { color: '#a06bf0', iconBg: 'rgba(160, 107, 240, 0.16)', desc: 'Understand insurance policies and accident protection.' },
  { color: '#3d8bff', iconBg: 'rgba(61, 139, 255, 0.16)', desc: 'Know the rules around working hours and breaks.' },
  { color: '#ff4d5e', iconBg: 'rgba(255, 77, 94, 0.16)', desc: 'Step-by-step guide to file a complaint and seek resolution.' },
];

const PersonIcon = ({ color }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Circle cx="10" cy="7" r="4" stroke={color} strokeWidth={1.8} />
    <Path d="M2 20c0-4 3.5-7 8-7 1.3 0 2.5.25 3.6.7" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
    <Circle cx="18" cy="18" r="3.4" stroke={color} strokeWidth={1.8} />
    <Path d="M16.6 18h2.8" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

const WalletIcon = ({ color }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path d="M3 7.5A2.5 2.5 0 0 1 5.5 5h11A2.5 2.5 0 0 1 19 7.5v.5H3v-.5Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M3 8h18v9a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Circle cx="15.5" cy="14.25" r="1" fill={color} />
  </Svg>
);

const ShieldIcon = ({ color }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path d="M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6l7-3Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M9 12l2 2 4-4.5" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const ClockIcon = ({ color }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Circle cx="12" cy="12" r="8.5" stroke={color} strokeWidth={1.8} />
    <Path d="M12 7.5V12l3 2" stroke={color} strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" />
  </Svg>
);

const DocumentIcon = ({ color }) => (
  <Svg width={22} height={22} viewBox="0 0 24 24" fill="none">
    <Path d="M6.5 3h8L19 7.5V19a2 2 0 0 1-2 2H6.5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M14 3v4.5H19" stroke={color} strokeWidth={1.8} strokeLinejoin="round" />
    <Path d="M8.5 12.5h6M8.5 15.5h6" stroke={color} strokeWidth={1.8} strokeLinecap="round" />
  </Svg>
);

const ICONS = [PersonIcon, WalletIcon, ShieldIcon, ClockIcon, DocumentIcon];

export default function KnowYourRightsScreen({ navigation }) {
  const [expandedCategory, setExpandedCategory] = useState(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [lang, setLang] = useState('en');
  const insets = useSafeAreaInsets();

  const filtered = RIGHTS_CONTENT.filter((cat) => {
    if (!searchQuery.trim()) return true;
    const q = searchQuery.toLowerCase();
    const catName = lang === 'hi' && cat.category_hi ? cat.category_hi : cat.category;
    return (
      catName.toLowerCase().includes(q) ||
      cat.items.some((item) => {
        const title = lang === 'hi' && item.title_hi ? item.title_hi : item.title;
        const body = lang === 'hi' && item.body_hi ? item.body_hi : item.body;
        return title.toLowerCase().includes(q) || body.toLowerCase().includes(q);
      })
    );
  });

  const toggleCategory = (catName) => {
    LayoutAnimation.configureNext(LayoutAnimation.Presets.easeInEaseOut);
    setExpandedCategory(expandedCategory === catName ? null : catName);
  };

  const askAI = (item) => {
    navigation.navigate('Chat', {
      preloadedMessage: `Explain more about: ${item.title}\n\n${item.body}\n\nSource: ${item.source_law}`,
    });
  };

  const { width: SCREEN_W } = useWindowDimensions();
  const isLarge = SCREEN_W > 560;

  return (
    <View style={styles.container}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingTop: insets.top + 34 },
          isLarge && { maxWidth: 560, alignSelf: 'center' },
        ]}
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.headerRow}>
          <PressableScale
            style={styles.backBtn}
            onPress={() => navigation.goBack()}
            accessibilityLabel="Go back"
            accessibilityRole="button"
          >
            <Svg width={18} height={18} viewBox="0 0 24 24" fill="none">
              <Path d="M19 12H5M12 19l-7-7 7-7" stroke={COL.orange} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
            </Svg>
          </PressableScale>

          <View style={styles.langToggle}>
            <PressableScale
              style={[styles.langOpt, lang === 'en' && styles.langOptActive]}
              onPress={() => { Haptics.selectionAsync(); setLang('en'); }}
              accessibilityLabel="Switch to English"
              accessibilityRole="button"
              accessibilityState={{ selected: lang === 'en' }}
            >
              <Text style={[styles.langOptText, lang === 'en' && styles.langOptTextActive]}>EN</Text>
            </PressableScale>
            <PressableScale
              style={[styles.langOpt, lang === 'hi' && styles.langOptActive]}
              onPress={() => { Haptics.selectionAsync(); setLang('hi'); }}
              accessibilityLabel="Switch to Hindi"
              accessibilityRole="button"
              accessibilityState={{ selected: lang === 'hi' }}
            >
              <Text style={[styles.langOptText, lang === 'hi' && styles.langOptTextActive]}>HI</Text>
            </PressableScale>
          </View>
        </View>

        <View style={styles.titleBlock}>
          <Text style={styles.title}>
            <Text style={styles.titleWhite}>Know Your </Text>
            <Text style={styles.titleAccent}>Rights</Text>
          </Text>
          <Text style={styles.subtitle}>Explore information about your rights and protections.</Text>
        </View>

        <View style={styles.searchBar}>
          <Svg width={16} height={16} viewBox="0 0 24 24" fill="none">
            <Circle cx="11" cy="11" r="7" stroke={COL.orange} strokeWidth={2} />
            <Path d="M21 21l-4.3-4.3" stroke={COL.orange} strokeWidth={2} strokeLinecap="round" />
          </Svg>
          <TextInput
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={(t) => { setSearchQuery(t); setExpandedCategory(null); }}
            placeholder={lang === 'hi' ? 'Adhikar jaankari khojein...' : 'Search rights information...'}
            placeholderTextColor={COL.textSecondary}
            accessibilityLabel="Search rights information"
            accessibilityRole="search"
          />
        </View>

        <View style={styles.cardList}>
          {filtered.length === 0 && searchQuery.trim() && (
            <View style={styles.emptyState}>
              <Text style={styles.emptyText}>No results found</Text>
              <Text style={styles.emptySubtext}>Try a different search term</Text>
            </View>
          )}

          {filtered.map((cat) => {
            const originalIdx = RIGHTS_CONTENT.indexOf(cat);
            const meta = CARD_META[originalIdx] || CARD_META[0];
            const IconComp = ICONS[originalIdx] || ICONS[0];
            const isExpanded = expandedCategory === cat.category;

            return (
              <View key={cat.category}>
                <PressableScale
                  onPress={() => {
                    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
                    toggleCategory(cat.category);
                  }}
                  accessibilityLabel={`${lang === 'hi' && cat.category_hi ? cat.category_hi : cat.category} category`}
                  accessibilityRole="button"
                  accessibilityState={{ expanded: isExpanded }}
                >
                  <LinearGradient
                    colors={['rgba(255, 255, 255, 0.035)', 'rgba(255, 255, 255, 0.015)']}
                    start={{ x: 0, y: 0 }}
                    end={{ x: 0, y: 1 }}
                    style={styles.card}
                  >
                    <View style={[styles.accentBar, { backgroundColor: meta.color, shadowColor: meta.color }]} />
                    <View style={[styles.iconBox, { backgroundColor: meta.iconBg }]}>
                      <IconComp color={meta.color} />
                    </View>
                    <View style={styles.cardText}>
                      <Text style={styles.cardTitle}>{lang === 'hi' && cat.category_hi ? cat.category_hi : cat.category}</Text>
                      <Text style={styles.cardDesc}>{meta.desc}</Text>
                    </View>
                    <View style={[styles.chevronBtn, isExpanded && styles.chevronBtnExpanded]}>
                      <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
                        <Path
                          d={isExpanded ? 'M5 15l7-7 7 7' : 'M9 5l7 7-7 7'}
                          stroke={COL.orange}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </Svg>
                    </View>
                  </LinearGradient>
                </PressableScale>

                {isExpanded && (
                  <View style={styles.itemsContainer}>
                    {cat.items.map((item, idx) => {
                      const title = lang === 'hi' && item.title_hi ? item.title_hi : item.title;
                      const body = lang === 'hi' && item.body_hi ? item.body_hi : item.body;
                      return (
                        <View key={idx} style={styles.itemCard}>
                          <Text style={styles.itemTitle}>{title}</Text>
                          <Text style={styles.itemBody}>{body}</Text>
                          <View style={styles.itemFooter}>
                            <Text style={styles.sourceLaw}>Source: {item.source_law}</Text>
                            <PressableScale
                              style={[styles.askBtn, { borderColor: meta.color }]}
                              onPress={() => { Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light); askAI(item); }}
                              accessibilityLabel={lang === 'hi' ? 'AI se puchein' : 'Ask AI'}
                              accessibilityRole="button"
                              accessibilityHint="Opens chat to ask about this right"
                            >
                              <Text style={[styles.askBtnText, { color: meta.color }]}>
                                {lang === 'hi' ? 'AI se puchein' : 'Ask AI'}
                              </Text>
                            </PressableScale>
                          </View>
                        </View>
                      );
                    })}
                  </View>
                )}
              </View>
            );
          })}
        </View>

        <View style={styles.footer}>
          <Svg width={14} height={14} viewBox="0 0 24 24" fill="none">
            <Path d="M12 3l7 3v5.5c0 4.5-3 7.5-7 9.5-4-2-7-5-7-9.5V6l7-3Z" stroke={COL.textSecondary} strokeWidth={1.5} strokeLinejoin="round" />
            <Path d="M9 12l2 2 4-4.5" stroke={COL.textSecondary} strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" />
          </Svg>
          <Text style={styles.footerText}>This is Legal Advice, check the app's policy page or talk to a lawyer</Text>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COL.bg,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  backBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: 'rgba(255, 255, 255, 0.04)',
    borderWidth: 1,
    borderColor: COL.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  langToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.07)',
    borderRadius: 999,
    padding: 4,
    gap: 2,
  },
  langOpt: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 999,
  },
  langOptActive: {
    backgroundColor: COL.orange,
    shadowColor: COL.orange,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.35,
    shadowRadius: 14,
    elevation: 6,
  },
  langOptText: {
    fontSize: 13,
    fontWeight: '600',
    color: COL.textSecondary,
  },
  langOptTextActive: {
    color: '#ffffff',
  },
  titleBlock: {
    marginBottom: 16,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: -0.5,
    lineHeight: 32,
    marginBottom: 8,
  },
  titleWhite: {
    color: '#ffffff',
  },
  titleAccent: {
    color: COL.orange,
  },
  subtitle: {
    color: COL.textSecondary,
    fontSize: 13,
    fontWeight: '400',
    lineHeight: 18,
    maxWidth: 420,
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    backgroundColor: 'rgba(255, 255, 255, 0.035)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.08)',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 11,
    marginBottom: 16,
  },
  searchInput: {
    flex: 1,
    color: COL.textPrimary,
    fontSize: 14,
    padding: 0,
  },
  cardList: {
    gap: 12,
  },
  card: {
    position: 'relative',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
    borderWidth: 1,
    borderColor: COL.cardBorder,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255, 255, 255, 0.02)',
    borderRadius: 14,
    padding: 14,
    paddingLeft: 22,
    overflow: 'hidden',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  accentBar: {
    position: 'absolute',
    left: 0,
    top: 12,
    bottom: 12,
    width: 2.5,
    borderRadius: 3,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.55,
    shadowRadius: 8,
    elevation: 3,
  },
  iconBox: {
    flexShrink: 0,
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cardText: {
    flex: 1,
    minWidth: 0,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#ffffff',
    letterSpacing: -0.15,
    marginBottom: 4,
  },
  cardDesc: {
    fontSize: 13,
    color: COL.textSecondary,
    lineHeight: 17,
  },
  chevronBtn: {
    flexShrink: 0,
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: 'rgba(255, 255, 255, 0.05)',
    borderWidth: 1,
    borderColor: COL.cardBorder,
    alignItems: 'center',
    justifyContent: 'center',
  },
  chevronBtnExpanded: {
    backgroundColor: 'rgba(255, 122, 26, 0.14)',
  },
  itemsContainer: {
    marginTop: 8,
    gap: 8,
  },
  itemCard: {
    backgroundColor: '#1a1a1a',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: COL.cardBorder,
  },
  itemTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#ffffff',
    marginBottom: 5,
    letterSpacing: -0.1,
  },
  itemBody: {
    fontSize: 12.5,
    color: COL.textSecondary,
    lineHeight: 17,
    marginBottom: 9,
  },
  itemFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  sourceLaw: {
    fontSize: 10,
    color: COL.textMuted,
    flex: 1,
    marginRight: 8,
  },
  askBtn: {
    borderWidth: 1.5,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
  },
  askBtnText: {
    fontSize: 11,
    fontWeight: '700',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
    marginTop: 24,
    paddingHorizontal: 4,
  },
  footerText: {
    flex: 1,
    fontSize: 11,
    color: COL.textSecondary,
    lineHeight: 15,
  },
  emptyState: {
    alignItems: 'center',
    paddingVertical: 28,
  },
  emptyText: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 3,
  },
  emptySubtext: {
    color: COL.textSecondary,
    fontSize: 12,
  },
});
