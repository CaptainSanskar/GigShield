import React, { useState, useRef, useEffect, useCallback } from 'react';
import { View, TextInput, StyleSheet, Keyboard, Platform, Pressable, Image } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import * as Haptics from 'expo-haptics';
import * as ImagePicker from 'expo-image-picker';
import { Ionicons } from '@expo/vector-icons';
import Svg, { Line, Polygon, Path } from 'react-native-svg';
import { FONT_FAMILIES } from '../constants/theme';
import { showAlert } from '../utils/alert';
import { prepareChatImage } from '../utils/imageResize';
import PressableScale from './ui/PressableScale';

let Voice = null;
if (Platform.OS !== 'web') {
  try {
    Voice = require('@react-native-voice/voice').default;
  } catch {}
}

const PLACEHOLDER = 'Ask me anything...';
const MAX_LENGTH = 4000;
const MAX_IMAGE_SIZE = 5 * 1024 * 1024; // 5MB
const LANG = 'en-IN';

const CHAT_BAR_CSS = `
.gs-chat-bar-wrap {
  position: relative;
  display: flex;
  width: 100%;
}

.gs-chat-bar__hint {
  text-align: center;
  font-size: 11px;
  color: #f59e0b;
  font-family: 'Inter', sans-serif;
  padding-bottom: 6px;
  letter-spacing: 0.3px;
}

.gs-chat-bar .chat-bar {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  width: 100%;
  height: 62px;
  padding: 0 12px 0 30px;
  border-radius: 999px;
  background: linear-gradient(100deg, #17273e 0%, #101a29 16%, #0b111b 40%, #0a0e15 100%);
  box-shadow:
    0 0 0 1px rgba(127, 227, 255, 0.08),
    0 0 14px rgba(56, 189, 248, 0.18),
    0 0 30px rgba(41, 160, 255, 0.10),
    0 16px 32px rgba(0, 0, 0, 0.55),
    inset 0 1px 0 rgba(255, 255, 255, 0.05);
}

.gs-chat-bar .chat-bar::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  padding: 1.5px;
  background: rgba(127, 227, 255, 0.22);
  -webkit-mask:
      linear-gradient(#fff 0 0) content-box,
      linear-gradient(#fff 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  pointer-events: none;
}

.gs-chat-bar .chat-bar::after {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: linear-gradient(180deg, rgba(255, 255, 255, 0.05), transparent 42%);
  pointer-events: none;
}

.gs-chat-bar .bar-btn {
  position: relative;
  z-index: 1;
  display: flex;
  align-items: center;
  justify-content: center;
  width: 34px;
  height: 34px;
  margin-right: 6px;
  border: none;
  background: transparent;
  color: rgba(167, 177, 194, 0.85);
  cursor: pointer;
  flex-shrink: 0;
  padding: 0;
  transition: color 0.15s ease, transform 0.15s ease;
}
.gs-chat-bar .bar-btn:hover { color: #d8e2f2; transform: scale(1.08); }
.gs-chat-bar .bar-btn:active { transform: scale(0.92); }
.gs-chat-bar .bar-btn svg { width: 20px; height: 20px; }

.gs-chat-bar .bar-btn--recording {
  color: #ef4444 !important;
  animation: gs-mic-pulse 1.2s ease-in-out infinite;
}
@keyframes gs-mic-pulse {
  0%, 100% { transform: scale(1); opacity: 1; }
  50% { transform: scale(1.15); opacity: 0.8; }
}

.gs-chat-bar .chat-bar__input {
  position: relative;
  z-index: 1;
  flex: 1;
  min-width: 0;
  border: none;
  outline: none;
  background: transparent;
  color: #e6ebf4;
  font-size: 16px;
  font-weight: 400;
  letter-spacing: 0.1px;
  font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
  padding: 0;
  margin: 0;
  line-height: 1.4;
}
.gs-chat-bar .chat-bar__input::placeholder {
  color: #a7b1c2;
  font-weight: 400;
}

.gs-chat-bar .chat-bar__send {
  position: relative;
  z-index: 1;
  display: grid;
  place-items: center;
  width: 38px;
  height: 38px;
  margin-left: 8px;
  border: none;
  border-radius: 50%;
  background: transparent;
  color: #f1f4f8;
  cursor: pointer;
  transition: transform 0.15s ease, color 0.15s ease;
  flex-shrink: 0;
  padding: 0;
}
.gs-chat-bar .chat-bar__send:hover { color: #ffffff; transform: scale(1.06); }
.gs-chat-bar .chat-bar__send:active { transform: scale(0.94); }
.gs-chat-bar .chat-bar__send:disabled,
.gs-chat-bar .chat-bar__send[aria-disabled="true"] {
  cursor: default;
  color: #5a6472;
  transform: none;
}
.gs-chat-bar .chat-bar__send[aria-disabled="true"] .sparkle { opacity: 0.35; }
.gs-chat-bar .send-icon { width: 20px; height: 20px; }
.gs-chat-bar .sparkle {
  position: absolute;
  color: #45b8ff;
  filter: drop-shadow(0 0 4px rgba(69, 184, 255, 0.9));
}
.gs-chat-bar .sparkle--big   { width: 10px; height: 10px; top: 1px; right: 0; }
.gs-chat-bar .sparkle--small { width: 6px;  height: 6px;  top: 12px; right: -3px; opacity: 0.85; }

.gs-chat-bar .image-preview {
  position: relative;
  z-index: 1;
  margin-right: 8px;
  border-radius: 8px;
  overflow: hidden;
  border: 1px solid rgba(127, 227, 255, 0.3);
}

.gs-chat-bar .image-preview img {
  width: 42px;
  height: 42px;
  object-fit: cover;
  display: block;
}

.gs-chat-bar .image-remove {
  position: absolute;
  top: -4px;
  right: -4px;
  width: 16px;
  height: 16px;
  border-radius: 50%;
  background: #ef4444;
  border: 1px solid #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  font-size: 10px;
  color: #fff;
  line-height: 1;
}

.gs-chat-bar .recording-label {
  position: absolute;
  bottom: -22px;
  left: 50%;
  transform: translateX(-50%);
  font-size: 11px;
  color: #ef4444;
  white-space: nowrap;
  font-family: 'Inter', sans-serif;
  letter-spacing: 0.3px;
  animation: gs-rec-label-fade 1.2s ease-in-out infinite;
}
@keyframes gs-rec-label-fade {
  0%, 100% { opacity: 1; }
  50% { opacity: 0.5; }
}

@media (max-width: 360px) {
  .gs-chat-bar .chat-bar { height: 56px; padding: 0 10px 0 24px; }
  .gs-chat-bar .chat-bar__send { width: 34px; height: 34px; }
  .gs-chat-bar .bar-btn { width: 30px; height: 30px; }
}
`;

const SEND_SVG = `<svg viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" class="send-icon">
  <line x1="22" y1="2" x2="11" y2="13" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" />
  <polygon points="22 2 15 22 11 13 2 9 22 2" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round" />
</svg>`;
const SPARKLE_BIG = `<svg viewBox="0 0 24 24" class="sparkle sparkle--big" fill="currentColor"><path d="M12 2 L13.8 9.2 L21 11 L13.8 12.8 L12 20 L10.2 12.8 L3 11 L10.2 9.2 Z" /></svg>`;
const SPARKLE_SMALL = `<svg viewBox="0 0 24 24" class="sparkle sparkle--small" fill="currentColor"><path d="M12 2 L13.8 9.2 L21 11 L13.8 12.8 L12 20 L10.2 12.8 L3 11 L10.2 9.2 Z" /></svg>`;
const ATTACH_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="m21.44 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 17.93 8.8l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48" /></svg>`;
const MIC_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z" /><path d="M19 10v2a7 7 0 0 1-14 0v-2" /><line x1="12" y1="19" x2="12" y2="22" /></svg>`;

function WebChatBar({ text, setText, handleSend, image, setImage, isRecording, onToggleRecording, sendBlocked }) {
  const canSend = text.trim().length > 0 || image;
  const inputRef = useRef(null);
  const fileInputRef = useRef(null);

  const onKeyDown = e => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleFileSelect = async e => {
    const file = e.target.files?.[0];
    // Allow picking the same file again after removing the attachment.
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      showAlert('Attach Image', 'Please select an image file');
      return;
    }
    if (file.size > MAX_IMAGE_SIZE) {
      showAlert('Image too large', 'Image must be less than 5MB');
      return;
    }
    const dataUrl = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    try {
      // Downscale now so sends and stored history stay small.
      const prepared = await prepareChatImage({ dataUrl, name: file.name });
      setImage(prepared);
    } catch {
      setImage({ uri: dataUrl, base64: dataUrl.split(',')[1] || '', name: file.name });
    }
  };

  const micClass = isRecording ? 'bar-btn bar-btn--recording' : 'bar-btn';

  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: CHAT_BAR_CSS }} />
      <div className="gs-chat-bar">
        {sendBlocked && (
          <div className="gs-chat-bar__hint">Wait for the current reply…</div>
        )}
        <div className="gs-chat-bar-wrap">
          <div className="chat-bar">
            <button
              type="button"
              className="bar-btn"
              aria-label="Attach image"
              tabIndex={0}
              onClick={() => fileInputRef.current?.click()}
              dangerouslySetInnerHTML={{ __html: ATTACH_SVG }}
            />
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              style={{ display: 'none' }}
              onChange={handleFileSelect}
            />
            {image && (
              <div className="image-preview">
                <img src={image.uri} alt="Attached" />
                <button
                  className="image-remove"
                  onClick={() => setImage(null)}
                  aria-label="Remove image"
                >
                  x
                </button>
              </div>
            )}
            <input
              ref={inputRef}
              type="text"
              className="chat-bar__input"
              placeholder={isRecording ? 'Listening...' : image ? 'Ask about this image...' : PLACEHOLDER}
              maxLength={MAX_LENGTH}
              value={text}
              onChange={e => setText(e.target.value)}
              onKeyDown={onKeyDown}
              aria-label="Type a message"
            />
            <button
              type="button"
              className={micClass}
              aria-label={isRecording ? 'Stop recording' : 'Voice message'}
              tabIndex={0}
              style={{ marginRight: 0 }}
              onClick={onToggleRecording}
              dangerouslySetInnerHTML={{ __html: MIC_SVG }}
            />
            {isRecording && <span className="recording-label">Listening...</span>}
            <button
              type="button"
              className="chat-bar__send"
              aria-label="Send"
              aria-disabled={!canSend}
              disabled={!canSend}
              onClick={e => {
                e.preventDefault();
                handleSend();
              }}
              dangerouslySetInnerHTML={{ __html: SEND_SVG + SPARKLE_BIG + SPARKLE_SMALL }}
            />
          </div>
        </div>
      </div>
    </>
  );
}

function NativeSendIcon({ disabled }) {
  const color = disabled ? '#5a6472' : '#f1f4f8';
  return (
    <Svg width={20} height={20} viewBox="0 0 24 24" fill="none">
      <Line x1="22" y1="2" x2="11" y2="13" stroke={color} strokeWidth={1.7} strokeLinecap="round" strokeLinejoin="round" />
      <Polygon points="22 2 15 22 11 13 2 9 22 2" stroke={color} strokeWidth={1.7} strokeLinejoin="round" strokeLinecap="round" fill="none" />
    </Svg>
  );
}

function NativeSparkle({ size, top, right, opacity }) {
  return (
    <Svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="#45b8ff"
      style={{ position: 'absolute', top, right, opacity, filter: 'drop-shadow(0 0 4px rgba(69, 184, 255, 0.9))' }}
    >
      <Path d="M12 2 L13.8 9.2 L21 11 L13.8 12.8 L12 20 L10.2 12.8 L3 11 L10.2 9.2 Z" />
    </Svg>
  );
}

function NativeChatBar({ text, setText, handleSend, image, setImage, isRecording, onToggleRecording, sendBlocked }) {
  const canSend = text.trim().length > 0 || image;

  const onSend = () => {
    if (!canSend) return;
    handleSend();
  };

  const pickImage = async () => {
    const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Please grant photo library access to attach images.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_SIZE) {
        showAlert('Image too large', 'Please select an image under 5MB.');
        return;
      }
      try {
        setImage(await prepareChatImage(asset));
      } catch {
        setImage({ uri: asset.uri, base64: asset.base64, name: asset.fileName || 'image.jpg' });
      }
    }
  };

  const takePhoto = async () => {
    const { status } = await ImagePicker.requestCameraPermissionsAsync();
    if (status !== 'granted') {
      showAlert('Permission needed', 'Please grant camera access to take photos.');
      return;
    }

    const result = await ImagePicker.launchCameraAsync({
      allowsEditing: true,
      quality: 0.8,
      base64: true,
    });

    if (!result.canceled && result.assets?.[0]) {
      const asset = result.assets[0];
      if (asset.fileSize && asset.fileSize > MAX_IMAGE_SIZE) {
        showAlert('Image too large', 'Please select an image under 5MB.');
        return;
      }
      try {
        setImage(await prepareChatImage(asset));
      } catch {
        setImage({ uri: asset.uri, base64: asset.base64, name: asset.fileName || 'photo.jpg' });
      }
    }
  };

  const showImageOptions = () => {
    showAlert('Attach Image', 'Choose an option', [
      { text: 'Take Photo', onPress: takePhoto },
      { text: 'Choose from Library', onPress: pickImage },
      { text: 'Cancel', style: 'cancel' },
    ]);
  };

  const inputRef = useRef(null);

  const micColor = isRecording ? '#ef4444' : 'rgba(167, 177, 194, 0.85)';

  return (
    <View style={nativeStyles.wrap}>
      {sendBlocked && (
        <Text style={nativeStyles.waitHint}>Wait for the current reply…</Text>
      )}
      <LinearGradient
        colors={['#17273e', '#101a29', '#0b111b', '#0a0e15']}
        start={{ x: 0, y: 0.3 }}
        end={{ x: 1, y: 0.7 }}
        style={nativeStyles.bar}
      >
        <View style={[nativeStyles.rim, { borderColor: isRecording ? 'rgba(239, 68, 68, 0.4)' : 'rgba(127, 227, 255, 0.22)' }]} pointerEvents="none" />
        <View style={nativeStyles.sheen} pointerEvents="none" />

        {image && (
          <View style={nativeStyles.imagePreview}>
            <Image source={{ uri: image.uri }} style={nativeStyles.imageThumb} />
            <Pressable style={nativeStyles.imageRemove} onPress={() => setImage(null)}>
              <Ionicons name="close" size={10} color="#fff" />
            </Pressable>
          </View>
        )}

        <Pressable
          style={nativeStyles.barBtn}
          onPress={showImageOptions}
          accessibilityLabel="Attach image"
          accessibilityRole="button"
        >
          <Ionicons name="image-outline" size={20} color="rgba(167, 177, 194, 0.85)" />
        </Pressable>

        <TextInput
          ref={inputRef}
          testID="chat-input"
          style={nativeStyles.input}
          placeholder={isRecording ? 'Listening...' : image ? 'Ask about this image...' : PLACEHOLDER}
          placeholderTextColor={isRecording ? '#ef4444' : '#a7b1c2'}
          value={text}
          onChangeText={setText}
          onSubmitEditing={onSend}
          returnKeyType="send"
          multiline
          maxLength={MAX_LENGTH}
          underlineColorAndroid="transparent"
          accessibilityLabel="Type a message"
        />

        <Pressable
          style={[nativeStyles.barBtn, { marginRight: 0 }]}
          onPress={onToggleRecording}
          accessibilityLabel={isRecording ? 'Stop recording' : 'Voice message'}
          accessibilityRole="button"
        >
          <Ionicons
            name={isRecording ? 'mic' : 'mic-outline'}
            size={20}
            color={micColor}
          />
        </Pressable>

        <PressableScale
          onPress={onSend}
          disabled={!canSend}
          style={nativeStyles.sendBtn}
          accessibilityLabel="Send message"
          accessibilityRole="button"
        >
          <View style={nativeStyles.sendInner}>
            <NativeSendIcon disabled={!canSend} />
            <NativeSparkle size={10} top={1} right={0} opacity={canSend ? 0.85 : 0.35} />
            <NativeSparkle size={6} top={12} right={-3} opacity={canSend ? 0.72 : 0.35} />
          </View>
        </PressableScale>
      </LinearGradient>

      {isRecording && (
        <View style={nativeStyles.recordingBadge}>
          <View style={nativeStyles.recordingDot} />
          <TextInput style={nativeStyles.recordingText} editable={false} placeholder="Listening..." placeholderTextColor="#ef4444" />
        </View>
      )}
    </View>
  );
}

const nativeStyles = StyleSheet.create({
  wrap: { position: 'relative', width: '100%' },
  waitHint: {
    textAlign: 'center',
    fontSize: 11,
    color: '#f59e0b',
    fontWeight: '600',
    letterSpacing: 0.3,
    paddingBottom: 6,
  },
  bar: {
    position: 'relative',
    zIndex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    minHeight: 62,
    paddingHorizontal: 12,
    paddingLeft: 16,
    borderRadius: 999,
    ...Platform.select({
      ios: { shadowColor: '#3bd0ff', shadowOpacity: 0.22, shadowRadius: 14, shadowOffset: { width: 0, height: 0 } },
      android: { elevation: 10 },
      default: {},
    }),
  },
  rim: { position: 'absolute', inset: 0, borderWidth: 1.5, borderRadius: 999 },
  sheen: { position: 'absolute', top: 0, left: 0, right: 0, height: '42%', borderRadius: 999, backgroundColor: 'rgba(255, 255, 255, 0.05)' },
  barBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center', marginRight: 6, flexShrink: 0 },
  input: {
    flex: 1, minWidth: 0, color: '#e6ebf4', fontFamily: FONT_FAMILIES.body,
    fontSize: 16, fontWeight: '400', letterSpacing: 0.1, paddingVertical: 0,
    paddingHorizontal: 0, maxHeight: 100,
  },
  sendBtn: { width: 44, height: 44, borderRadius: 22, marginLeft: 8, alignItems: 'center', justifyContent: 'center', flexShrink: 0 },
  sendInner: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  imagePreview: { position: 'relative', marginRight: 8, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: 'rgba(127, 227, 255, 0.3)' },
  imageThumb: { width: 42, height: 42, borderRadius: 8 },
  imageRemove: {
    position: 'absolute', top: -4, right: -4, width: 20, height: 20, borderRadius: 10,
    backgroundColor: '#ef4444', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1, borderColor: '#fff',
  },
  recordingBadge: {
    position: 'absolute', top: -32, alignSelf: 'center',
    flexDirection: 'row', alignItems: 'center', gap: 6,
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderRadius: 12, paddingHorizontal: 10, paddingVertical: 4,
    borderWidth: 1, borderColor: 'rgba(239, 68, 68, 0.3)',
  },
  recordingDot: {
    width: 6, height: 6, borderRadius: 3, backgroundColor: '#ef4444',
  },
  recordingText: {
    fontSize: 11, color: '#ef4444', fontWeight: '600', letterSpacing: 0.3,
    padding: 0, minWidth: 60,
  },
});

function useSpeechRecognition(setText, getText) {
  const [isRecording, setIsRecording] = useState(false);
  const recognitionRef = useRef(null);
  const finalTextRef = useRef('');
  const baseTextRef = useRef('');

  const applyTranscript = (combined) => {
    // Append to whatever the user had typed instead of overwriting it.
    const base = baseTextRef.current;
    setText(base ? `${base.trimEnd()} ${combined}`.trim() : combined);
  };

  useEffect(() => {
    return () => {
      if (recognitionRef.current) {
        try { recognitionRef.current.abort(); } catch {}
      }
      if (Voice) {
        // Remove handlers so a warm singleton can't fire into an unmounted bar.
        try {
          Voice.onSpeechStart = null;
          Voice.onSpeechEnd = null;
          Voice.onSpeechResults = null;
          Voice.onSpeechError = null;
          Voice.destroy();
        } catch {}
      }
    };
  }, []);

  const toggleRecording = useCallback(() => {
    if (isRecording) {
      stopRecording();
    } else {
      startRecording();
    }
  }, [isRecording, setText]);

  const startRecording = useCallback(() => {
    finalTextRef.current = '';
    baseTextRef.current = (getText?.() || '').trim();

    if (Platform.OS === 'web') {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        showAlert('Not supported', 'Speech recognition is not supported in this browser. Try Chrome or Edge.');
        return;
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = LANG;
      recognition.maxAlternatives = 1;

      recognition.onresult = event => {
        let interim = '';
        let final = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;
          if (event.results[i].isFinal) {
            final += transcript;
          } else {
            interim += transcript;
          }
        }
        if (final) {
          finalTextRef.current += final;
        }
        applyTranscript(finalTextRef.current + interim);
      };

      recognition.onerror = event => {
        console.log('[Voice] Web error:', event.error);
        setIsRecording(false);
        if (event.error === 'no-speech') {
          showAlert('No speech detected', 'Couldn\'t hear anything. Try again.');
        } else if (event.error === 'not-allowed') {
          showAlert('Microphone blocked', 'Please allow microphone access in your browser settings.');
        }
      };

      recognition.onend = () => {
        setIsRecording(false);
      };

      recognitionRef.current = recognition;
      try {
        recognition.start();
        setIsRecording(true);
      } catch {
        setIsRecording(false);
      }
    } else {
      if (!Voice) {
        showAlert('Not available', 'Speech recognition is not available on this device.');
        return;
      }

      Voice.onSpeechStart = () => {};
      Voice.onSpeechEnd = () => { setIsRecording(false); };
      Voice.onSpeechResults = event => {
        const result = event.value?.[0] || '';
        if (result) {
          applyTranscript(result);
        }
      };
      Voice.onSpeechError = event => {
        console.log('[Voice] Native error:', event.error);
        setIsRecording(false);
        if (event.error?.code === '7') {
          showAlert('No speech detected', 'Couldn\'t hear anything. Try again.');
        } else if (event.error?.code === '5' || event.error?.code === '6') {
          showAlert('Microphone blocked', 'Please allow microphone access in Settings.');
        }
      };

      Voice.start(LANG).then(() => {
        setIsRecording(true);
      }).catch(err => {
        console.log('[Voice] Start failed:', err);
        showAlert('Could not start', 'Speech recognition failed to start. Try again.');
      });
    }
  }, [setText]);

  const stopRecording = useCallback(async () => {
    if (Platform.OS === 'web') {
      if (recognitionRef.current) {
        try {
          await recognitionRef.current.stop();
        } catch {}
      }
    } else {
      if (Voice) {
        Voice.stop().catch(() => {});
      }
    }
    setIsRecording(false);
  }, []);

  return { isRecording, toggleRecording, stopRecording };
}

export default React.memo(function ChatComposer({ onSend }) {
  const [text, setText] = useState('');
  const [image, setImage] = useState(null);
  const [sendBlocked, setSendBlocked] = useState(false);
  const insets = useSafeAreaInsets();
  const textRef = useRef('');
  textRef.current = text;
  const { isRecording, toggleRecording, stopRecording } = useSpeechRecognition(setText, () => textRef.current);

  useEffect(() => {
    if (!sendBlocked) return;
    const id = setTimeout(() => setSendBlocked(false), 2000);
    return () => clearTimeout(id);
  }, [sendBlocked]);

  const handleSend = async () => {
    if (isRecording) await stopRecording();
    if (!text.trim() && !image) return;
    if (Platform.OS !== 'web') Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    // onSend reports whether the message was accepted; if it wasn't (a reply
    // is still pending), keep the composed text instead of silently dropping it.
    const accepted = onSend(text, image);
    if (accepted === false) {
      setSendBlocked(true);
      return;
    }
    setText('');
    setImage(null);
    if (Platform.OS !== 'web') Keyboard.dismiss();
  };

  return (
    <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) }]}>
      {Platform.OS === 'web' ? (
        <WebChatBar text={text} setText={setText} handleSend={handleSend} image={image} setImage={setImage} isRecording={isRecording} onToggleRecording={toggleRecording} sendBlocked={sendBlocked} />
      ) : (
        <NativeChatBar text={text} setText={setText} handleSend={handleSend} image={image} setImage={setImage} isRecording={isRecording} onToggleRecording={toggleRecording} sendBlocked={sendBlocked} />
      )}
    </View>
  );
});

const styles = StyleSheet.create({
  container: { paddingHorizontal: 12, paddingTop: 10 },
});

