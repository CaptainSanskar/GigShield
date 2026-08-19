import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TextInput,
  Pressable,
  StyleSheet,
  Keyboard,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import ChatMessage from './ChatMessage';
import TypingIndicator from './TypingIndicator';
import { SHADOWS } from '../constants/theme';
import PressableScale from './ui/PressableScale';

/* global setTimeout */

function getTimestamp() {
  const now = new Date();
  let h = now.getHours();
  const m = now.getMinutes().toString().padStart(2, '0');
  const ampm = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${h}:${m} ${ampm}`;
}

// Embedded chat bound to one temporary document session.
// Renders ChatMessage bubbles (reusing the app's source badges) plus a
// minimal composer. All answering logic lives in the parent via `onAsk`.
export default function DocChat({ session, onAsk, disabled, maxHeight }) {
  const [messages, setMessages] = useState(() =>
    (session?.chat || []).map(m => ({
      type: m.role === 'user' ? 'user' : 'ai',
      text: m.content,
      time: m.time || getTimestamp(),
      sourceType: m.sourceType || null,
      sources: m.sources || null,
    }))
  );
  const [text, setText] = useState('');
  const [isTyping, setIsTyping] = useState(false);
  const scrollRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current && messages.length > 0) {
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages, isTyping]);

  const canSend = text.trim().length > 0 && !isTyping && !disabled;

  const handleSend = async () => {
    const question = text.trim();
    if (!question || isTyping || disabled) return;
    setText('');
    setMessages(prev => [...prev, { type: 'user', text: question, time: getTimestamp() }]);
    setIsTyping(true);
    try {
      const result = await onAsk(question);
      setMessages(prev => [
        ...prev,
        {
          type: 'ai',
          text: result?.answer || 'Sorry, I could not answer that. Try rephrasing your question.',
          time: getTimestamp(),
          sourceType: result?.sourceType || null,
          sources: result?.sources || null,
        },
      ]);
    } catch (err) {
      setMessages(prev => [
        ...prev,
        { type: 'ai', text: 'Something went wrong. Please try again.', time: getTimestamp() },
      ]);
    } finally {
      setIsTyping(false);
      if (Platform.OS !== 'web') Keyboard.dismiss();
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Ionicons name="chatbubble-ellipses-outline" size={16} color="#ff8a4d" />
        <Text style={styles.headerTitle}>Ask about this document</Text>
      </View>

      {messages.length === 0 ? (
        <View style={styles.emptyState}>
          <Ionicons name="sparkles-outline" size={20} color="rgba(255,255,255,0.4)" />
          <Text style={styles.emptyText}>
            Ask anything about the uploaded document. If the answer isn't in the document, the app
            will search the internet — and will clearly say so.
          </Text>
        </View>
      ) : (
        <ScrollView
          ref={scrollRef}
          style={[styles.list, maxHeight && { maxHeight }]}
          contentContainerStyle={styles.listContent}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg, i) => (
            <ChatMessage
              key={`${msg.time}-${i}`}
              type={msg.type}
              text={msg.text}
              time={msg.time}
              sourceType={msg.sourceType}
              sources={msg.sources}
              index={i}
            />
          ))}
          {isTyping && <TypingIndicator />}
        </ScrollView>
      )}

      <View style={styles.composer}>
        <TextInput
          ref={inputRef}
          style={styles.input}
          placeholder={disabled ? 'Add a document to start asking' : 'Ask about the document...'}
          placeholderTextColor="#6b6864"
          value={text}
          onChangeText={setText}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          multiline
          maxLength={2000}
          editable={!disabled}
          onKeyPress={e => {
            if (
              Platform.OS === 'web' &&
              e.nativeEvent?.key === 'Enter' &&
              !e.nativeEvent?.shiftKey
            ) {
              e.preventDefault();
              handleSend();
            }
          }}
          accessibilityLabel="Ask a question about the document"
        />
        <PressableScale
          onPress={handleSend}
          disabled={!canSend}
          style={[styles.sendBtn, !canSend && styles.sendBtnDisabled]}
          accessibilityLabel="Send question"
          accessibilityRole="button"
        >
          {isTyping ? (
            <ActivityIndicator size="small" color="#fff" />
          ) : (
            <Ionicons name="arrow-up" size={18} color="#fff" />
          )}
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: '100%',
    marginTop: 16,
    backgroundColor: '#120e0c',
    borderWidth: 1,
    borderColor: 'rgba(255, 138, 77, 0.25)',
    borderRadius: 18,
    overflow: 'hidden',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(255,255,255,0.07)',
  },
  headerTitle: {
    color: '#f7f6f4',
    fontSize: 14,
    fontWeight: '700',
  },
  emptyState: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
    padding: 14,
  },
  emptyText: {
    flex: 1,
    color: '#9d9a96',
    fontSize: 12.5,
    lineHeight: 19,
  },
  list: {
    maxHeight: 320,
  },
  listContent: {
    paddingVertical: 12,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 8,
    padding: 10,
    borderTopWidth: 1,
    borderTopColor: 'rgba(255,255,255,0.07)',
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 90,
    borderRadius: 20,
    backgroundColor: 'rgba(255,255,255,0.06)',
    color: '#f7f6f4',
    fontSize: 14,
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#ff5a1f',
    alignItems: 'center',
    justifyContent: 'center',
    ...SHADOWS.glowOrangeSubtle,
  },
  sendBtnDisabled: {
    backgroundColor: 'rgba(255,255,255,0.12)',
  },
});
