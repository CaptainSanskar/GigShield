import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  StyleSheet,
  Animated,
  Platform,
} from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import ChatHeader from '../components/ChatHeader';
import ChatMessage from '../components/ChatMessage';
import TypingIndicator from '../components/TypingIndicator';
import ChatComposer from '../components/ChatComposer';
import MenuModal from '../components/MenuModal';
import ChatHistoryModal from '../components/ChatHistoryModal';
import SectionHeader from '../components/ui/SectionHeader';
import PressableScale from '../components/ui/PressableScale';
import { answerFromPolicy } from '../policy';
import { sendMessage, sendMessageStream } from '../services/api';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS, FONT_FAMILIES } from '../constants/theme';
import { sanitizeInput } from '../utils/sanitize';
import { showAlert } from '../utils/alert';
import {
  loadConversations,
  saveConversations,
  getActiveConversationId,
  saveActiveConversationId,
  createConversation,
  deleteConversation,
} from '../local/chatStore';

const MAX_MESSAGE_LENGTH = 4000;
const MAX_HISTORY_MESSAGES = 50;

function getTimestamp() {
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

let messageSeq = 0;
function nextMessageId() {
  messageSeq += 1;
  return `msg_${Date.now()}_${messageSeq}`;
}

// Strip the base64 payload before a message is written to storage — only the
// small thumbnail travels into the persisted conversations list, keeping it
// far below the AsyncStorage/localStorage quota. The in-memory history keeps
// the full image so the AI still sees it in follow-up questions this session.
function toPersistedImage(image) {
  if (!image) return undefined;
  const uri = image.thumb || image.uri;
  if (!uri) return undefined;
  return { uri, name: image.name };
}

const CHEVRON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="m9 18 6-6-6-6" /></svg>`;

const QUICK_ACTIONS = [
  {
    navKey: 'KnowYourRights',
    theme: 'card--purple',
    accent: '#a855f7',
    glowStrong: 'rgba(168, 85, 247, 0.65)',
    title: 'Know Your Rights',
    desc: 'Worker rights encyclopedia at your fingertips',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 13c0 5-3.5 7.5-7.35 8.83a2 2 0 0 1-1.3-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z" /><path d="m9 12 2 2 4-4" /></svg>`,
  },
  {
    navKey: 'DocumentAnalyzer',
    theme: 'card--orange',
    accent: '#f59e0b',
    glowStrong: 'rgba(245, 158, 11, 0.65)',
    title: 'Analyze Document',
    desc: 'Scan & understand legal documents instantly',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z" /><path d="M14 2v4a2 2 0 0 0 2 2h4" /><path d="M10 9H8" /><path d="M16 13H8" /><path d="M16 17H8" /></svg>`,
  },
  {
    navKey: 'LetterGenerator',
    theme: 'card--blue',
    accent: '#3b82f6',
    glowStrong: 'rgba(59, 130, 246, 0.65)',
    title: 'Generate Letter',
    desc: 'Draft appeals & complaints in minutes',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.375 2.625a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4Z" /></svg>`,
  },
  {
    navKey: 'EmergencyContacts',
    theme: 'card--red',
    accent: '#ef4444',
    glowStrong: 'rgba(239, 68, 68, 0.65)',
    title: 'Emergency SOS',
    desc: 'Quick access to help when you need it',
    iconSvg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z" /><path d="M12 9v4" /><path d="M12 17h.01" /></svg>`,
  },
];

const SUGGESTIONS = ['My rights as a worker', 'Report workplace issue', 'Legal letter draft'];

const CARD_CSS = `
.quick-grid {
  display: grid;
  grid-template-columns: repeat(2, 1fr);
  gap: 14px;
  width: 100%;
  margin-bottom: 14px;
}

.quick-grid .card {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  text-decoration: none;
  padding: 16px 16px 16px;
  border-radius: 12px;
  background-color: #050505;
  border: 1px solid transparent;
  overflow: visible;
  cursor: pointer;
  transition: transform 0.25s ease, box-shadow 0.25s ease;
}

.quick-grid .card:hover {
  transform: translateY(-4px);
}

.quick-grid .card::before {
  content: "";
  position: absolute;
  inset: 0;
  border-radius: inherit;
  background: radial-gradient(140% 120% at 100% 100%, var(--glow-strong) 0%, transparent 62%);
  opacity: 0.594;
  z-index: 0;
  pointer-events: none;
  overflow: hidden;
}

.quick-grid .card::after {
  content: "";
  position: absolute;
  right: -36px;
  bottom: -36px;
  width: 120px;
  height: 120px;
  border-radius: 50%;
  background: radial-gradient(circle, var(--glow-strong) 0%, transparent 70%);
  filter: blur(24px);
  opacity: 0.713;
  z-index: -1;
  pointer-events: none;
}

.quick-grid .card > * {
  position: relative;
  z-index: 1;
}

.quick-grid .chevron {
  position: absolute;
  top: 14px;
  right: 14px;
  color: rgba(255, 255, 255, 0.45);
  width: 14px;
  height: 14px;
  z-index: 1;
}

.quick-grid .chevron svg {
  width: 100%;
  height: 100%;
}

.quick-grid .icon-badge {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 42px;
  height: 42px;
  border-radius: 50%;
  border: 1.5px solid var(--accent);
  background: radial-gradient(circle at 35% 30%, var(--glow-strong) 0%, rgba(0, 0, 0, 0) 75%);
  box-shadow: 0 0 9.68px var(--glow-strong), inset 0 0 7.92px var(--glow-strong);
  margin-bottom: 12px;
  color: var(--accent);
}

.quick-grid .icon-badge svg {
  width: 22px;
  height: 22px;
}

.quick-grid .card-title {
  font-family: 'Inter', sans-serif;
  font-size: 18px;
  font-weight: 600;
  color: #ffffff;
  letter-spacing: -0.01em;
  margin-bottom: 4px;
}

.quick-grid .card-desc {
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 400;
  line-height: 1.35;
  color: #9a9a9f;
  max-width: 240px;
}

.quick-grid .card--purple {
  --accent: #a855f7;
  --glow-strong: rgba(168, 85, 247, 0.65);
  border-color: rgba(168, 85, 247, 0.6);
  box-shadow:
    0 0 16px rgba(168, 85, 247, 0.238),
    10px 14px 45px rgba(168, 85, 247, 0.277),
    25px 30px 80px rgba(168, 85, 247, 0.198);
}
.quick-grid .card--purple:hover {
  box-shadow:
    0 0 22px rgba(168, 85, 247, 0.356),
    10px 14px 55px rgba(168, 85, 247, 0.396),
    25px 30px 100px rgba(168, 85, 247, 0.277);
}

.quick-grid .card--orange {
  --accent: #f59e0b;
  --glow-strong: rgba(245, 158, 11, 0.65);
  border-color: rgba(245, 158, 11, 0.6);
  box-shadow:
    0 0 16px rgba(245, 158, 11, 0.238),
    10px 14px 45px rgba(245, 158, 11, 0.277),
    25px 30px 80px rgba(245, 158, 11, 0.198);
}
.quick-grid .card--orange:hover {
  box-shadow:
    0 0 22px rgba(245, 158, 11, 0.356),
    10px 14px 55px rgba(245, 158, 11, 0.396),
    25px 30px 100px rgba(245, 158, 11, 0.277);
}

.quick-grid .card--blue {
  --accent: #3b82f6;
  --glow-strong: rgba(59, 130, 246, 0.65);
  border-color: rgba(59, 130, 246, 0.6);
  box-shadow:
    0 0 16px rgba(59, 130, 246, 0.238),
    10px 14px 45px rgba(59, 130, 246, 0.277),
    25px 30px 80px rgba(59, 130, 246, 0.198);
}
.quick-grid .card--blue:hover {
  box-shadow:
    0 0 22px rgba(59, 130, 246, 0.356),
    10px 14px 55px rgba(59, 130, 246, 0.396),
    25px 30px 100px rgba(59, 130, 246, 0.277);
}

.quick-grid .card--red {
  --accent: #ef4444;
  --glow-strong: rgba(239, 68, 68, 0.65);
  border-color: rgba(239, 68, 68, 0.6);
  box-shadow:
    0 0 16px rgba(239, 68, 68, 0.238),
    10px 14px 45px rgba(239, 68, 68, 0.277),
    25px 30px 80px rgba(239, 68, 68, 0.198);
}
.quick-grid .card--red:hover {
  box-shadow:
    0 0 22px rgba(239, 68, 68, 0.356),
    10px 14px 55px rgba(239, 68, 68, 0.396),
    25px 30px 100px rgba(239, 68, 68, 0.277);
}

.quick-grid .card:focus-visible {
  outline: 2px solid #ffffff;
  outline-offset: 3px;
}

@media (prefers-reduced-motion: reduce) {
  .quick-grid .card {
    transition: none;
  }
}
`;

export default function ChatScreen({ navigation, route }) {
  const [messages, setMessages] = useState([]);
  const [isTyping, setIsTyping] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [historyVisible, setHistoryVisible] = useState(false);
  const [conversations, setConversations] = useState([]);
  const [activeConversationId, setActiveConversationId] = useState(null);
  const scrollRef = useRef(null);
  const historyRef = useRef([]);
  const fadeAnim = useRef(new Animated.Value(0)).current;

  // Load conversations on mount
  useEffect(() => {
    (async () => {
      const saved = await loadConversations();
      setConversations(saved);
      const activeId = await getActiveConversationId();
      if (activeId && saved.find(c => c.id === activeId)) {
        setActiveConversationId(activeId);
        const active = saved.find(c => c.id === activeId);
        if (active) {
          setMessages(active.messages.map((m, i) => ({
            id: m.id || `saved_${i}`,
            type: m.role === 'user' ? 'user' : 'ai',
            text: m.content,
            time: m.createdAt
              ? new Date(m.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
              : '',
            image: m.image || null,
          })));
          const history = active.messages.map((m, i) => ({
            id: m.id || `saved_${i}`,
            createdAt: m.createdAt,
            role: m.role,
            content: m.content,
            image: m.image || undefined,
          }));
          historyRef.current = history;
        }
      }
    })();
  }, []);

  // Persist conversations with debounce to avoid serializing on every message
  useEffect(() => {
    if (conversations.length === 0) return;
    const id = setTimeout(() => saveConversations(conversations), 1500);
    return () => clearTimeout(id);
  }, [conversations]);

  useEffect(() => {
    Animated.timing(fadeAnim, { toValue: 1, duration: 500, useNativeDriver: true }).start();
  }, []);

  useEffect(() => {
    const id = setTimeout(() => {
      scrollRef.current?.scrollTo({ y: 0, animated: false });
    }, 0);
    return () => clearTimeout(id);
  }, []);

  const handleSendRef = useRef(null);
  const isSendingRef = useRef(false);

  useEffect(() => {
    let timeoutId;
    if (route.params?.preloadedMessage) {
      const msg = route.params.preloadedMessage;
      navigation.setParams({ preloadedMessage: null });
      // Route through the latest handleSend (fresh activeConversationId),
      // not the one captured when the param first appeared.
      timeoutId = setTimeout(() => handleSendRef.current?.(msg), 500);
    }
    return () => {
      if (timeoutId) clearTimeout(timeoutId);
    };
  }, [route.params?.preloadedMessage]);

  const runSend = useCallback(async (sanitized, image) => {
    const userMsg = { id: nextMessageId(), type: 'user', text: sanitized.trim() || 'Image attached', time: getTimestamp(), image };
    const userMessage = { role: 'user', content: sanitized.trim() || 'Please analyze this image', image };

    // Create new conversation if none exists
    let currentConvoId = activeConversationId;
    let createdNewConversation = false;
    if (!currentConvoId) {
      const newConvo = createConversation(sanitized.trim() || 'Image attached');
      currentConvoId = newConvo.id;
      createdNewConversation = true;
      setConversations(prev => [newConvo, ...prev]);
      setActiveConversationId(currentConvoId);
      saveActiveConversationId(currentConvoId);
    }

    setMessages(prev => [...prev, userMsg]);
    setIsTyping(true);

    // --- /gig command routing ---
    const GIG_PREFIX = '/gig';
    const trimmedText = sanitized.trim();
    const isGigCommand = trimmedText.toLowerCase().startsWith(GIG_PREFIX);

    let result;
    let queryText = '';
    try {
      if (isGigCommand) {
        queryText = trimmedText.slice(GIG_PREFIX.length).trim();
        if (!queryText) {
          result = {
            success: true,
            content: 'Please type your question after /gig\n\nExample: /gig What are my rights as a Zomato delivery partner?',
          };
        } else {
          const policyAnswer = await answerFromPolicy(queryText);
          result = {
            success: true,
            content: policyAnswer.answer,
            sourceType: policyAnswer.sourceType,
          };
        }
      } else {
        // Normal chat — streaming for instant feedback
        const chatHistory = [...historyRef.current, userMessage].slice(-MAX_HISTORY_MESSAGES);
        const aiMsgId = nextMessageId();
        const aiMsg = { id: aiMsgId, type: 'ai', text: '', time: getTimestamp(), sourceType: null, sources: [] };
        setMessages(prev => [...prev, aiMsg]);

        let fullText = '';
        try {
          for await (const chunk of sendMessageStream(chatHistory)) {
            fullText += chunk;
            setMessages(prev => prev.map(m => m.id === aiMsgId ? { ...m, text: fullText } : m));
          }
          result = { success: true, content: fullText };
        } catch (streamErr) {
          // If streaming fails, try non-streaming fallback
          try {
            result = await sendMessage(chatHistory);
            setMessages(prev => prev.map(m => m.id === aiMsgId ? { ...m, text: result.content || '' } : m));
          } catch (fallbackErr) {
            setMessages(prev => prev.filter(m => m.id !== aiMsgId));
            result = { success: false, error: 'Something went wrong. Please try again.' };
          }
        }
      }
    } catch (err) {
      console.error('[ChatScreen] handleSend error:', err);
      const msg = err.message || '';
      if (msg.includes('network') || msg.includes('fetch') || msg.includes('Failed to fetch') || msg.includes('Network request')) {
        result = { success: false, error: 'No internet connection. Please check your network and try again.' };
      } else {
        result = { success: false, error: 'Something went wrong. Please try again.' };
      }
    } finally {
      setIsTyping(false);
      isSendingRef.current = false;
    }

    // Now update history ref with the actual user message
    const effectiveContent = queryText ? queryText : sanitized.trim();
    const nowIso = new Date().toISOString();
    const historyUserMsg = { id: userMsg.id, createdAt: nowIso, role: 'user', content: effectiveContent, image };
    historyRef.current = [...historyRef.current, historyUserMsg];

    if (result.success) {
      const aiMessage = { id: `hist_${Date.now()}`, createdAt: nowIso, role: 'assistant', content: result.content };
      // For streaming, the AI message was already added/updated in setMessages above.
      // For /gig commands, add it now.
      if (isGigCommand) {
        const aiMsg = {
          id: nextMessageId(),
          type: 'ai',
          text: result.content,
          time: getTimestamp(),
          sourceType: result.sourceType || null,
          sources: result.sources || [],
        };
        setMessages(prev => [...prev, aiMsg]);
      }
      historyRef.current = [...historyRef.current, aiMessage];

      // Update conversation in storage (base64 stripped via toPersistedImage)
      setConversations(prev => prev.map(c => {
        if (c.id !== currentConvoId) return c;
        return {
          ...c,
          messages: historyRef.current.map(m => ({
            ...m,
            image: toPersistedImage(m.image),
          })),
          updatedAt: nowIso,
        };
      }));
    } else {
      // A failed first exchange must not leave a permanent empty
      // "ghost" conversation in the history list.
      if (createdNewConversation) {
        setConversations(prev => prev.filter(c => c.id !== currentConvoId));
        setActiveConversationId(prevId => {
          if (prevId === currentConvoId) {
            saveActiveConversationId(null);
            return null;
          }
          return prevId;
        });
      }
      const errorMsg = {
        id: nextMessageId(),
        type: 'ai',
        text: result.error || 'Something went wrong. Please try again.',
        time: getTimestamp(),
      };
      setMessages(prev => [...prev, errorMsg]);
    }
  }, [activeConversationId]);

  // Synchronous guard so the composer instantly knows whether its message
  // was accepted (and can keep the typed text when it wasn't).
  const handleSend = useCallback((text, image = null) => {
    const sanitized = sanitizeInput(text || '');
    if (!sanitized.trim() && !image) return false;
    if (sanitized.length > MAX_MESSAGE_LENGTH) {
      showAlert('Message Too Long', `Please keep messages under ${MAX_MESSAGE_LENGTH} characters.`);
      return false;
    }
    // Guard against concurrent sends: two parallel requests would snapshot
    // history before either completes, dropping context and reordering replies.
    if (isSendingRef.current) return false;
    isSendingRef.current = true;

    runSend(sanitized, image);
    return true;
  }, [runSend]);

  useEffect(() => {
    handleSendRef.current = handleSend;
  }, [handleSend]);

  const handleNewChat = useCallback(() => {
    if (isSendingRef.current) return;
    setMessages([]);
    historyRef.current = [];
    setActiveConversationId(null);
    saveActiveConversationId(null);
  }, []);

  const handleDeleteConversation = useCallback(async (id) => {
    try {
      const updated = await deleteConversation(id);
      setConversations(updated);
      if (activeConversationId === id) {
        handleNewChat();
      }
    } catch (err) {
      console.warn('[ChatScreen] delete conversation failed:', err);
      showAlert('Error', 'Could not delete the conversation. Please try again.');
    }
  }, [activeConversationId, handleNewChat]);

  const handleSelectConversation = useCallback((id) => {
    if (isSendingRef.current) return;
    const convo = conversations.find(c => c.id === id);
    if (!convo) return;

    setActiveConversationId(id);
    saveActiveConversationId(id);
    setMessages(convo.messages.map((m, i) => ({
      id: m.id || `saved_${id}_${i}`,
      type: m.role === 'user' ? 'user' : 'ai',
      text: m.content,
      time: m.createdAt
        ? new Date(m.createdAt).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
        : '',
      image: m.image || null,
    })));
    const history = convo.messages.map((m, i) => ({
      id: m.id || `saved_${id}_${i}`,
      createdAt: m.createdAt,
      role: m.role,
      content: m.content,
      image: m.image || undefined,
    }));
    historyRef.current = history;
  }, [conversations]);

  const handleBack = useCallback(() => {
    handleNewChat();
  }, [handleNewChat]);
  const toggleMenu = useCallback(() => setMenuVisible(prev => !prev), []);
  const closeMenu = useCallback(() => setMenuVisible(false), []);
  const toggleHistory = useCallback(() => setHistoryVisible(prev => !prev), []);
  const closeHistory = useCallback(() => setHistoryVisible(false), []);

  return (
    <View style={styles.container}>
      <StatusBar style="light" hidden={false} />

      <Animated.View style={[styles.content, { opacity: fadeAnim }]}>
        <ChatHeader
          onBack={handleBack}
          onMenu={toggleMenu}
          menuOpen={menuVisible}
          onHistoryPress={toggleHistory}
          historyOpen={historyVisible}
        />

        <ScrollView
          ref={scrollRef}
          style={styles.messagesList}
          contentContainerStyle={styles.messagesContent}
          showsVerticalScrollIndicator={false}
          onContentSizeChange={() => {
            if (messages.length > 0) {
              scrollRef.current?.scrollToEnd({ animated: true });
            }
          }}
        >
          {messages.length === 0 && (
              <View style={styles.emptyState}>
              <Image
                source={require('../../assets/hero-banner.jpg')}
                style={styles.heroBanner}
                resizeMode="cover"
                accessibilityLabel="GigShield AI — Turning legal confusion into confident action"
              />

              <SectionHeader title="Quick Actions" style={styles.sectionHeader} />

              {Platform.OS === 'web' ? (
                <>
                  <style dangerouslySetInnerHTML={{ __html: CARD_CSS }} />
                  <div className="quick-grid">
                    {QUICK_ACTIONS.map(action => (
                      <a
                        key={action.navKey}
                        className={`card ${action.theme}`}
                        onClick={e => {
                          e.preventDefault();
                          navigation.navigate(action.navKey);
                        }}
                        href="#"
                        role="button"
                        tabIndex={0}
                        aria-label={action.title}
                        onKeyDown={e => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            navigation.navigate(action.navKey);
                          }
                        }}
                      >
                        <span
                          className="chevron"
                          dangerouslySetInnerHTML={{ __html: CHEVRON_SVG }}
                        />
                        <span
                          className="icon-badge"
                          dangerouslySetInnerHTML={{ __html: action.iconSvg }}
                        />
                        <h2 className="card-title">{action.title}</h2>
                        <p className="card-desc">{action.desc}</p>
                      </a>
                    ))}
                  </div>
                </>
              ) : (
                <View style={styles.quickActionsGrid}>
                  {QUICK_ACTIONS.map(action => {
                    const accent = action.accent;
                    const glow = action.glowStrong.replace(/rgba?\(([^)]+)\)/, (_, p) => {
                      const [r, g, b, a] = p.split(',').map(s => s.trim());
                      return `rgba(${r}, ${g}, ${b}, ${(parseFloat(a) * 0.396).toFixed(2)})`;
                    });
                    return (
                      <PressableScale
                        key={action.navKey}
                        onPress={() => navigation.navigate(action.navKey)}
                        style={[
                          styles.quickActionCard,
                          {
                            borderColor: accent + '99',
                            shadowColor: accent,
                            shadowOpacity: 0.436,
                            shadowRadius: 19.36,
                            shadowOffset: { width: 10, height: 14 },
                            elevation: 10,
                          },
                        ]}
                        accessibilityLabel={action.title}
                        accessibilityRole="button"
                      >
                        <View style={[styles.quickActionWash, { backgroundColor: glow }]} />
                        <Ionicons
                          name="chevron-forward"
                          size={14}
                          color="rgba(255,255,255,0.45)"
                          style={styles.quickActionChevron}
                        />
                        <View
                          style={[
                            styles.quickActionIconBadge,
                            { borderColor: accent, backgroundColor: glow },
                          ]}
                        >
                          <Ionicons name="book" size={20} color={accent} />
                        </View>
                        <Text style={styles.quickActionTitle}>{action.title}</Text>
                        <Text style={styles.quickActionDesc}>{action.desc}</Text>
                      </PressableScale>
                    );
                  })}
                </View>
              )}

              <SectionHeader title="Try Asking" style={styles.sectionHeader} />

              <View style={styles.suggestionChips}>
                {SUGGESTIONS.map((s, i) => (
                  <PressableScale
                    key={i}
                    onPress={() => handleSend(s)}
                    style={styles.suggestionChip}
                    accessibilityLabel={s}
                    accessibilityRole="button"
                    accessibilityHint="Sends this as a message"
                  >
                    <Ionicons
                      name="chatbubble-outline"
                      size={14}
                      color={COLORS.accent}
                      style={styles.suggestionIcon}
                    />
                    <Text style={styles.suggestionText}>{s}</Text>
                  </PressableScale>
                ))}
              </View>
            </View>
          )}

          {messages.map((msg, i) => (
            <ChatMessage
              key={msg.id || `msg_${i}`}
              type={msg.type}
              text={msg.text}
              time={msg.time}
              image={msg.image}
              sourceType={msg.sourceType}
              sources={msg.sources}
              index={i}
            />
          ))}

          {isTyping && <TypingIndicator />}
        </ScrollView>

        <ChatComposer onSend={handleSend} />
      </Animated.View>

      <MenuModal
        visible={menuVisible}
        onClose={closeMenu}
        navigation={navigation}
        currentScreen="Chat"
      />

      <ChatHistoryModal
        visible={historyVisible}
        onClose={closeHistory}
        conversations={conversations}
        activeId={activeConversationId}
        onSelectConversation={handleSelectConversation}
        onNewChat={handleNewChat}
        onDeleteConversation={handleDeleteConversation}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.background,
  },
  content: {
    flex: 1,
  },
  messagesList: {
    flex: 1,
  },
  messagesContent: {
    paddingTop: 90,
    paddingBottom: 8,
    flexGrow: 1,
  },
  emptyState: {
    paddingHorizontal: 20,
    paddingVertical: 16,
  },
  heroBanner: {
    width: '100%',
    height: 210,
    borderRadius: RADIUS['2xl'],
    overflow: 'hidden',
    marginBottom: 24,
  },
  sectionHeader: {
    paddingHorizontal: 0,
    marginBottom: 12,
  },
  quickActionsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 14,
  },
  quickActionCard: {
    width: '47.5%',
    minHeight: 128,
    borderRadius: 12,
    backgroundColor: '#050505',
    borderWidth: 1,
    padding: 14,
    overflow: 'visible',
  },
  quickActionWash: {
    position: 'absolute',
    right: -30,
    bottom: -30,
    width: 110,
    height: 110,
    borderRadius: 55,
    opacity: 0.554,
  },
  quickActionChevron: {
    position: 'absolute',
    top: 12,
    right: 12,
  },
  quickActionIconBadge: {
    width: 40,
    height: 40,
    borderRadius: 20,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },
  quickActionTitle: {
    color: '#ffffff',
    fontSize: 14,
    fontWeight: '700',
    letterSpacing: -0.3,
    marginBottom: 3,
  },
  quickActionDesc: {
    color: '#9a9a9f',
    fontSize: 10.5,
    lineHeight: 15,
  },
  suggestionChips: {
    gap: 10,
  },
  suggestionChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderWidth: 1.5,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    paddingHorizontal: 16,
    paddingVertical: 12,
    ...SHADOWS.xs,
  },
  suggestionIcon: {
    marginRight: 10,
  },
  suggestionText: {
    color: COLORS.textPrimary,
    fontFamily: FONT_FAMILIES.bodyMedium,
    fontSize: 15,
    fontWeight: '500',
  },
});
