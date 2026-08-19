import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { SafeAreaView, StyleSheet, View, Platform, ActivityIndicator, Text, useWindowDimensions } from 'react-native';
import { NavigationContainer, useNavigationContainerRef } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import {
  useFonts,
  SpaceGrotesk_500Medium,
  SpaceGrotesk_700Bold,
} from '@expo-google-fonts/space-grotesk';
import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
} from '@expo-google-fonts/inter';
import * as Linking from 'expo-linking';
import { onAuthStateChange, getSession, ensureProfile } from './src/services/auth';
import ErrorBoundary from './src/components/ErrorBoundary';
import OfflineBanner from './src/components/OfflineBanner';
import { SettingsProvider } from './src/context/SettingsContext';
import { ThemeColorsProvider } from './src/context/ThemeColorsContext';
import { COLORS } from './src/constants/colors';
import { RADIUS, SHADOWS, SPACING, GRADIENTS } from './src/constants/theme';


const LoginScreen = lazy(() => import('./src/screens/LoginScreen'));
const ChatScreen = lazy(() => import('./src/screens/ChatScreen'));
const EvidenceVaultScreen = lazy(() => import('./src/screens/EvidenceVaultScreen'));
const EvidenceDetailScreen = lazy(() => import('./src/screens/EvidenceDetailScreen'));
const DocumentAnalyzerScreen = lazy(() => import('./src/screens/DocumentAnalyzerScreen'));
const LetterGeneratorScreen = lazy(() => import('./src/screens/LetterGeneratorScreen'));
const KnowYourRightsScreen = lazy(() => import('./src/screens/KnowYourRightsScreen'));
const PlatformSupportScreen = lazy(() => import('./src/screens/PlatformSupportScreen'));
const EmergencyContactsScreen = lazy(() => import('./src/screens/EmergencyContactsScreen'));
const SettingsScreen = lazy(() => import('./src/screens/SettingsScreen'));
const PolicyRadarScreen = lazy(() => import('./src/screens/PolicyRadarScreen'));

const Stack = createNativeStackNavigator();

function PremiumLoader() {
  return (
    <View style={styles.loaderContainer}>
      <LinearGradient
        colors={GRADIENTS.baseDark}
        style={styles.loaderGradient}
      />
      <View style={styles.loaderContent}>
        <View style={styles.loaderLogo}>
          <LinearGradient
            colors={[COLORS.accent, COLORS.orangeDark]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.loaderLogoGlow}
          >
            <Text style={styles.loaderLogoText}>GS</Text>
          </LinearGradient>
        </View>
        <ActivityIndicator size="large" color={COLORS.accent} style={styles.loaderSpinner} />
        <Text style={styles.loaderText}>Loading GigShield...</Text>
      </View>
    </View>
  );
}

function ScreenWrapper({ children }) {
  return (
    <ErrorBoundary>
      <Suspense fallback={<PremiumLoader />}>
        {children}
      </Suspense>
    </ErrorBoundary>
  );
}

export default function App() {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const isMountedRef = useRef(true);
  const { width: SCREEN_W, height: SCREEN_H } = useWindowDimensions();
  // Uniform proportional scale: the fixed 390x844 canvas is zoomed to fit the
  // device. Capped at 1.0 so very wide/desktop views stay a clean phone size.
  // Frozen to the largest observed viewport: on Android the soft keyboard
  // resizes the window, and recomputing here would zoom the whole app out
  // every time the keyboard opened.
  const maxDimsRef = useRef({ w: SCREEN_W, h: SCREEN_H });
  if (SCREEN_W > maxDimsRef.current.w) maxDimsRef.current.w = SCREEN_W;
  if (SCREEN_H > maxDimsRef.current.h) maxDimsRef.current.h = SCREEN_H;
  const scale = Math.min(maxDimsRef.current.w / 390, maxDimsRef.current.h / 844, 1);

  // Block rendering until all weights of both font families are loaded.
  // Web renders with system font fallbacks anyway (the bundled weights are
  // only referenced on native), so it must not wait on font downloads.
  const [fontsLoaded] = useFonts(
    Platform.OS === 'web' ? {} : {
      SpaceGrotesk_500Medium,
      SpaceGrotesk_700Bold,
      Inter_400Regular,
      Inter_500Medium,
      Inter_600SemiBold,
    }
  );

  const navigationRef = useNavigationContainerRef();

  useEffect(() => {
    isMountedRef.current = true;

    // Restore persisted session on mount
    getSession().then((session) => {
      if (isMountedRef.current) {
        setUser(session?.user || null);
        setLoading(false);
      }
    });

    // Subscribe to auth state changes (sign-in, sign-out, token refresh)
    const { data } = onAuthStateChange((u) => {
      if (isMountedRef.current) {
        setUser(u);
        setLoading(false);
        // Auto-create/update profile row when user signs in
        if (u) ensureProfile(u);
      }
    });

    // Handle native deep link (OAuth callback from gigaap:// scheme)
    const linkingSub = Linking.addEventListener('url', ({ url }) => {
      // Supabase redirects here after Google OAuth — session is parsed automatically
      // by the Supabase client. The onAuthStateChange listener above will fire.
      getSession().then((session) => {
        if (isMountedRef.current && session?.user) {
          setUser(session.user);
          ensureProfile(session.user);
        }
      });
    });

    return () => {
      isMountedRef.current = false;
      data?.subscription?.unsubscribe();
      linkingSub?.remove();
    };
  }, []);

  useEffect(() => {
    if (!navigationRef.isReady()) return;
    if (user) {
      navigationRef.reset({ index: 0, routes: [{ name: 'Chat' }] });
    } else {
      // Signed out (or no session): always drop back to the Login screen so a
      // stale authenticated stack never lingers after signOut().
      navigationRef.reset({ index: 0, routes: [{ name: 'Login' }] });
    }
  }, [user]);

  if (loading || !fontsLoaded) {
    if (Platform.OS === 'web') {
      return (
        <View style={styles.webWrapper}>
          <View style={[styles.canvas, { transform: [{ scale }] }]}>
            <PremiumLoader />
          </View>
        </View>
      );
    }
    return (
      <View style={styles.nativeWrapper}>
        <View style={[styles.canvas, { transform: [{ scale }] }]}>
          <PremiumLoader />
        </View>
      </View>
    );
  }

  const content = (
    <ErrorBoundary>
    <SettingsProvider>
      <ThemeColorsProvider>
        <NavigationContainer ref={navigationRef}>
          <SafeAreaView style={styles.container}>
            <OfflineBanner />
            <Stack.Navigator
              initialRouteName={user ? 'Chat' : 'Login'}
              screenOptions={{
                headerShown: false,
                animation: 'slide_from_right',
                animationDuration: 300,
                contentStyle: { backgroundColor: COLORS.background },
              }}
            >
            <Stack.Screen name="Login">
              {(props) => <ScreenWrapper><LoginScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="Chat">
              {(props) => <ScreenWrapper><ChatScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="EvidenceVault">
              {(props) => <ScreenWrapper><EvidenceVaultScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="EvidenceDetail">
              {(props) => <ScreenWrapper><EvidenceDetailScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="DocumentAnalyzer">
              {(props) => <ScreenWrapper><DocumentAnalyzerScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="LetterGenerator">
              {(props) => <ScreenWrapper><LetterGeneratorScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="KnowYourRights">
              {(props) => <ScreenWrapper><KnowYourRightsScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="PlatformSupport">
              {(props) => <ScreenWrapper><PlatformSupportScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="EmergencyContacts">
              {(props) => <ScreenWrapper><EmergencyContactsScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="PolicyRadar">
              {(props) => <ScreenWrapper><PolicyRadarScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
            <Stack.Screen name="Settings">
              {(props) => <ScreenWrapper><SettingsScreen {...props} /></ScreenWrapper>}
            </Stack.Screen>
          </Stack.Navigator>
        </SafeAreaView>
      </NavigationContainer>
      </ThemeColorsProvider>
    </SettingsProvider>
    </ErrorBoundary>
  );

  if (Platform.OS === 'web') {
    return (
      <View style={styles.webWrapper}>
        <View style={[styles.canvas, { transform: [{ scale }] }]}>
          {content}
        </View>
      </View>
    );
  }

  return (
    <View style={styles.nativeWrapper}>
      <View style={[styles.canvas, { transform: [{ scale }] }]}>
        {content}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loaderContainer: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  loaderGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  loaderContent: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  loaderLogo: {
    width: 72,
    height: 72,
    marginBottom: 24,
  },
  loaderLogoGlow: {
    width: 72,
    height: 72,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glowAccent,
  },
  loaderLogoText: {
    color: COLORS.white,
    fontSize: 28,
    fontWeight: '800',
    letterSpacing: 2,
  },
  loaderSpinner: {
    marginBottom: 16,
  },
  loaderText: {
    color: COLORS.textSecondary,
    fontSize: 14,
    fontWeight: '600',
  },
  webWrapper: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    width: '100vw',
    height: '100vh',
    overflow: 'hidden',
  },
  nativeWrapper: {
    flex: 1,
    backgroundColor: COLORS.background,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  // Fixed 390x844 design canvas. The entire UI is laid out at this exact
  // size and then uniformly scaled to fit the device (see `scale` in App).
  canvas: {
    position: 'relative',
    width: 390,
    height: 844,
    overflow: 'hidden',
    backgroundColor: COLORS.background,
  },
});