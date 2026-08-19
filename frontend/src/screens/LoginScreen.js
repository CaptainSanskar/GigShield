import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  Platform,
  ActivityIndicator,
  useWindowDimensions,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import Svg, { Path } from 'react-native-svg';
import { VideoView, useVideoPlayer } from 'expo-video';
import { signInWithGoogle } from '../services/auth';
import { COLORS } from '../constants/colors';
import PressableScale from '../components/ui/PressableScale';

const VIDEO_SOURCE = require('../../assets/loginvideo.mp4');


/* ============================================================
   Web-only CSS: premium hover + frosted-glass backdrop-filter
   (Native branch falls back to a flat translucent fill.)
   ============================================================ */
const WEB_CSS = `
.gs-login .gs-btn {
  transition: transform 0.18s cubic-bezier(0.32, 0.72, 0, 1),
              border-color 0.18s ease,
              box-shadow 0.18s ease,
              background-color 0.18s ease;
}
.gs-login .gs-btn-google {
  background-color: rgba(20, 20, 20, 0.55);
  -webkit-backdrop-filter: blur(18px) saturate(140%);
  backdrop-filter: blur(18px) saturate(140%);
}
.gs-login .gs-btn-google:hover {
  border-color: rgba(255, 255, 255, 0.26);
  transform: translateY(-1px);
}

.gs-login video::-webkit-media-controls { display: none !important; }
.gs-login video::cue { display: none; }
@media (prefers-reduced-motion: reduce) {
  .gs-login .gs-btn { transition: none; }
  .gs-login .gs-btn-google:hover { transform: none; }
}
@media (max-width: 360px) {
  .gs-login .gs-btn { height: 52px; border-radius: 26px; }
  .gs-login .gs-btn-label { font-size: 15px; }
}
`;

/* ----- Google multicolor mark (same paths as the old LoginForm) ----- */
function GoogleMark({ size = 22 }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
      <Path
        d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
        fill="#4285F4"
      />
      <Path
        d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
        fill="#34A853"
      />
      <Path
        d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
        fill="#FBBC05"
      />
      <Path
        d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
        fill="#EA4335"
      />
    </Svg>
  );
}

/* ============================================================
   Web background — raw <video> for rock-solid autoplay semantics
   ============================================================ */
function WebVideoBackground() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: WEB_CSS }} />
      <video
        autoPlay
        muted
        loop
        playsInline
        // eslint-disable-next-line react/no-precompiled-video
        src={VIDEO_SOURCE}
        style={{
          position: 'absolute',
          inset: 0,
          width: '100%',
          height: '100%',
          objectFit: 'cover',
          pointerEvents: 'none',
        }}
        aria-hidden="true"
        tabIndex={-1}
      />
    </>
  );
}

/* ============================================================
   Native background — expo-video VideoView + useVideoPlayer
   ============================================================ */
function NativeVideoBackground() {
  const player = useVideoPlayer(VIDEO_SOURCE, p => {
    p.loop = true;
    p.muted = true;
    p.play();
  });
  return (
    <VideoView
      player={player}
      contentFit="cover"
      nativeControls={false}
      style={{
        position: 'absolute',
        inset: 0,
        width: '100%',
        height: '100%',
      }}
      pointerEvents="none"
      accessibilityLabel="Cinematic background"
    />
  );
}

/* ============================================================
   Screen
   ============================================================ */
export default function LoginScreen({ navigation }) {
  const { height: screenHeight } = useWindowDimensions();

  // entrance animations
  const fadeToVideo = useRef(new Animated.Value(1)).current; // black overlay fades out
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const logoScale = useRef(new Animated.Value(0.85)).current;
  const buttonsFade = useRef(new Animated.Value(0)).current;
  const buttonsSlide = useRef(new Animated.Value(20)).current;
  const termsFade = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    // 1) black scrim fades away revealing the first decoded frame
    Animated.timing(fadeToVideo, {
      toValue: 0,
      duration: 700,
      useNativeDriver: true,
    }).start();
    // 2) wordmark spring + fade
    Animated.parallel([
      Animated.spring(logoScale, {
        toValue: 1,
        damping: 14,
        stiffness: 110,
        useNativeDriver: true,
      }),
      Animated.timing(fadeAnim, { toValue: 1, duration: 600, useNativeDriver: true }),
    ]).start();
    // 3) button stack slides up + fades in (delayed 300ms)
    setTimeout(() => {
      Animated.parallel([
        Animated.timing(buttonsFade, { toValue: 1, duration: 500, useNativeDriver: true }),
        Animated.timing(buttonsSlide, { toValue: 0, duration: 500, useNativeDriver: true }),
      ]).start();
    }, 300);
    // 4) terms line fades in (delayed 700ms)
    setTimeout(() => {
      Animated.timing(termsFade, { toValue: 1, duration: 300, useNativeDriver: true }).start();
    }, 700);
  }, [fadeToVideo, fadeAnim, logoScale, buttonsFade, buttonsSlide, termsFade]);

  // auth state
  const [googleLoading, setGoogleLoading] = useState(false);

  const handleGoogle = async () => {
    if (googleLoading) return;
    setGoogleLoading(true);
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    try {
      const result = await signInWithGoogle();
      if (result.success && result.__test) {
        navigation.navigate('Chat');
      }
    } catch (e) {
      // silent
    } finally {
      setGoogleLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <StatusBar style="light" hidden={false} />

      {Platform.OS === 'web' ? <WebVideoBackground /> : <NativeVideoBackground />}

      {/* uniform dark scrim */}
      <View style={styles.scrim} pointerEvents="none" />

      {/* bottom-weighted vertical vignette (top transparent -> 0.55 at bottom) */}
      <LinearGradient
        colors={['rgba(0,0,0,0)', 'rgba(0,0,0,0)', 'rgba(0,0,0,0.55)']}
        locations={[0, 0.62, 1]}
        style={styles.vignette}
        pointerEvents="none"
      />

      {/* black intro overlay that fades out as the first video frame decodes */}
      <Animated.View style={[styles.introOverlay, { opacity: fadeToVideo }]} pointerEvents="none" />

      <SafeAreaView style={styles.content}>
        {/* top brand wordmark (pure type, no cartouche) */}
        <Animated.View
          style={[styles.brand, { opacity: fadeAnim, transform: [{ scale: logoScale }] }]}
        >
          <Text style={styles.brandName}>GigShield</Text>
          <Text style={styles.brandTagline}>YOUR LEGAL SHIELD</Text>
        </Animated.View>

        <View style={styles.spacerTop} />

        <View style={styles.spacerBottom} />

        {/* action stack */}
        <Animated.View
          style={[
            styles.actions,
            { opacity: buttonsFade, transform: [{ translateY: buttonsSlide }] },
          ]}
        >
          {/* continue with google */}
          <PressableScale
            onPress={handleGoogle}
            disabled={googleLoading}
            style={styles.googleBtn}
            accessibilityLabel="Continue with Google"
            accessibilityRole="button"
            accessibilityHint="Signs in with your Google account"
          >
            {googleLoading ? (
              <ActivityIndicator color={COLORS.textPrimary} size="small" />
            ) : (
              <GoogleMark size={22} />
            )}
            <Text style={styles.googleBtnLabel}>
              {googleLoading ? 'Signing in…' : 'Continue with Google'}
            </Text>
          </PressableScale>
        </Animated.View>

        {/* terms */}
        <Animated.View style={[styles.termsWrap, { opacity: termsFade }]}>
          <Text style={styles.terms}>
            By continuing, you agree to our Terms of Service and Privacy Policy
          </Text>
        </Animated.View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  scrim: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: 'rgba(0, 0, 0, 0.30)',
    zIndex: 1,
  },
  vignette: {
    ...StyleSheet.absoluteFillObject,
    zIndex: 2,
  },
  introOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: COLORS.background,
    zIndex: 3,
  },
  content: {
    flex: 1,
    zIndex: 10,
    paddingHorizontal: 24,
  },
  brand: {
    alignItems: 'center',
    paddingTop: 64,
  },
  brandName: {
    color: COLORS.textPrimary,
    fontSize: 40,
    fontWeight: '800',
    letterSpacing: 1,
  },
  brandTagline: {
    color: COLORS.accent,
    fontSize: 11,
    fontWeight: '500',
    letterSpacing: 4,
    textTransform: 'uppercase',
    marginTop: 8,
  },
  spacerTop: {
    flex: 1,
  },
  spacerBottom: {
    flex: 2,
  },
  actions: {
    gap: 12,
  },
  googleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    height: 56,
    borderRadius: 28,
    paddingVertical: 0,
    paddingHorizontal: 20,
    backgroundColor: 'rgba(20, 20, 20, 0.55)',
    borderWidth: 1.5,
    borderColor: 'rgba(255, 255, 255, 0.14)',
    gap: 12,
  },
  googleBtnLabel: {
    color: COLORS.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    letterSpacing: 0.2,
  },
  termsWrap: {
    alignItems: 'center',
    paddingTop: 18,
    paddingBottom: 12,
  },
  terms: {
    color: COLORS.textMuted,
    fontSize: 11.5,
    fontWeight: '500',
    letterSpacing: 0.3,
    textAlign: 'center',
    lineHeight: 16,
  },
});
