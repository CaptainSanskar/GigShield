import React, { useEffect, useRef, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  Animated,
  useWindowDimensions,
  TouchableWithoutFeedback,
  ScrollView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { COLORS } from '../constants/colors';
import { RADIUS, SPACING, SHADOWS, FONT_FAMILIES } from '../constants/theme';
import PressableScale from './ui/PressableScale';
import { formatConversationTime, deleteConversation } from '../local/chatStore';

const WEB_HISTORY_CSS = `
.history-backdrop {
  position: fixed;
  inset: 0;
  background: rgba(0, 0, 0, 0.7);
  z-index: 998;
  animation: historyFadeIn 200ms ease-out;
}
@keyframes historyFadeIn {
  from { opacity: 0; }
  to { opacity: 1; }
}

.history-panel {
  position: fixed;
  top: 0;
  left: 0;
  bottom: 0;
  width: 82%;
  max-width: 340px;
  background: #0A0A0A;
  border-right: 1px solid rgba(250, 250, 248, 0.08);
  z-index: 999;
  display: flex;
  flex-direction: column;
  animation: historySlideIn 300ms cubic-bezier(0.32, 0.72, 0, 1);
  box-shadow: 8px 0 32px rgba(0, 0, 0, 0.5);
}
@keyframes historySlideIn {
  from { transform: translateX(-100%); }
  to { transform: translateX(0); }
}

.history-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 16px 20px;
  border-bottom: 1px solid rgba(250, 250, 248, 0.08);
}

.history-title {
  color: #FAFAF8;
  font-family: 'Space Grotesk', sans-serif;
  font-size: 20px;
  font-weight: 700;
  letter-spacing: 0.3px;
}

.history-close {
  width: 36px;
  height: 36px;
  border-radius: 18px;
  background: rgba(250, 250, 248, 0.06);
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s;
  color: #FAFAF8;
}
.history-close:hover {
  background: rgba(250, 250, 248, 0.12);
  transform: scale(1.05);
}

.history-new-btn {
  display: flex;
  align-items: center;
  gap: 12px;
  margin: 12px 16px;
  padding: 14px 16px;
  border-radius: 14px;
  background: rgba(246, 59, 5, 0.12);
  border: 1px solid rgba(246, 59, 5, 0.25);
  cursor: pointer;
  transition: background 0.2s, transform 0.15s, box-shadow 0.2s;
}
.history-new-btn:hover {
  background: rgba(246, 59, 5, 0.2);
  transform: translateY(-1px);
  box-shadow: 0 4px 16px rgba(246, 59, 5, 0.25);
}
.history-new-btn:active {
  transform: scale(0.98);
}

.history-new-icon {
  width: 38px;
  height: 38px;
  border-radius: 10px;
  background: rgba(246, 59, 5, 0.18);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: #F63B05;
}

.history-new-text {
  color: #F63B05;
  font-size: 15px;
  font-weight: 700;
  letter-spacing: 0.2px;
}

.history-list {
  flex: 1;
  overflow-y: auto;
  padding: 4px 16px 16px;
}
.history-list::-webkit-scrollbar { width: 4px; }
.history-list::-webkit-scrollbar-thumb { background: rgba(250, 250, 248, 0.1); border-radius: 2px; }

.history-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 12px 14px;
  border-radius: 12px;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s;
  margin-bottom: 4px;
  position: relative;
}
.history-item:hover {
  background: rgba(250, 250, 248, 0.05);
}
.history-item:active {
  transform: scale(0.98);
}
.history-item.active {
  background: rgba(246, 59, 5, 0.1);
  border: 1px solid rgba(246, 59, 5, 0.25);
}
.history-item:not(.active) {
  border: 1px solid transparent;
}

.history-item-icon {
  width: 36px;
  height: 36px;
  border-radius: 10px;
  background: rgba(250, 250, 248, 0.06);
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
  color: rgba(250, 250, 248, 0.5);
}
.history-item.active .history-item-icon {
  background: rgba(246, 59, 5, 0.18);
  color: #F63B05;
}

.history-item-content {
  flex: 1;
  min-width: 0;
}

.history-item-title {
  color: #FAFAF8;
  font-size: 14px;
  font-weight: 600;
  line-height: 18px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.history-item.active .history-item-title {
  color: #F63B05;
}

.history-item-time {
  color: rgba(250, 250, 248, 0.35);
  font-size: 11px;
  font-weight: 500;
  margin-top: 2px;
}

.history-item-delete {
  width: 28px;
  height: 28px;
  border-radius: 8px;
  background: transparent;
  border: none;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: background 0.2s, transform 0.15s, opacity 0.2s;
  color: rgba(250, 250, 248, 0.55);
  flex-shrink: 0;
  opacity: 0;
}
.history-item:hover .history-item-delete {
  opacity: 1;
}
.history-item-delete:hover {
  background: rgba(229, 72, 77, 0.2);
  color: #E5484D;
  transform: scale(1.1);
}
.history-item-delete:active {
  transform: scale(0.9);
}

.history-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  padding: 48px 20px;
  text-align: center;
}

.history-empty-icon {
  color: rgba(250, 250, 248, 0.15);
  margin-bottom: 16px;
}

.history-empty-title {
  color: rgba(250, 250, 248, 0.5);
  font-size: 16px;
  font-weight: 600;
  margin-bottom: 6px;
}

.history-empty-desc {
  color: rgba(250, 250, 248, 0.3);
  font-size: 13px;
  line-height: 18px;
}
`;

export default React.memo(function ChatHistoryModal({ visible, onClose, conversations, activeId, onSelectConversation, onNewChat, onDeleteConversation }) {
  const { width: SCREEN_W } = useWindowDimensions();
  const slideAnim = useRef(new Animated.Value(-SCREEN_W)).current;
  const fadeAnim = useRef(new Animated.Value(0)).current;
  const [isVisible, setIsVisible] = useState(false);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let anim;
    if (visible) {
      setIsVisible(true);
      anim = Animated.parallel([
        Animated.spring(slideAnim, {
          toValue: 0,
          damping: 22,
          stiffness: 180,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 1,
          duration: 200,
          useNativeDriver: true,
        }),
      ]);
      anim.start();
    } else {
      anim = Animated.parallel([
        Animated.timing(slideAnim, {
          toValue: -SCREEN_W,
          duration: 200,
          useNativeDriver: true,
        }),
        Animated.timing(fadeAnim, {
          toValue: 0,
          duration: 150,
          useNativeDriver: true,
        }),
      ]);
      anim.start(() => setIsVisible(false));
    }
    return () => anim?.stop();
  }, [visible]);

  if (!isVisible && !visible) return null;

  const handleNewChat = () => {
    onNewChat();
    onClose();
  };

  const handleSelect = (id) => {
    onSelectConversation(id);
    onClose();
  };

  const handleDelete = async (id) => {
    onDeleteConversation(id);
  };

  if (Platform.OS === 'web') {
    return (
      <>
        <style dangerouslySetInnerHTML={{ __html: WEB_HISTORY_CSS }} />
        <div className="history-backdrop" onClick={onClose} />
        <div className="history-panel">
          <div className="history-header">
            <span className="history-title">Chat History</span>
            <button className="history-close" onClick={onClose} aria-label="Close">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M18 6 6 18" /><path d="m6 6 12 12" />
              </svg>
            </button>
          </div>

          <div className="history-new-btn" onClick={handleNewChat} role="button" tabIndex={0}>
            <div className="history-new-icon">
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 5v14" /><path d="M5 12h14" />
              </svg>
            </div>
            <span className="history-new-text">New Chat</span>
          </div>

          <div className="history-list">
            {conversations.length === 0 ? (
              <div className="history-empty">
                <div className="history-empty-icon">
                  <svg width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                </div>
                <div className="history-empty-title">No conversations yet</div>
                <div className="history-empty-desc">Start a new chat and it will appear here</div>
              </div>
            ) : (
              conversations.map((convo) => (
                <div
                  key={convo.id}
                  className={`history-item${activeId === convo.id ? ' active' : ''}`}
                  onClick={() => handleSelect(convo.id)}
                  role="button"
                  tabIndex={0}
                >
                  <div className="history-item-icon">
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                    </svg>
                  </div>
                  <div className="history-item-content">
                    <div className="history-item-title">{convo.title}</div>
                    <div className="history-item-time">{formatConversationTime(convo.updatedAt)}</div>
                  </div>
                  <button
                    className="history-item-delete"
                    onClick={(e) => { e.stopPropagation(); handleDelete(convo.id); }}
                    aria-label="Delete conversation"
                  >
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M18 6 6 18" /><path d="m6 6 12 12" />
                    </svg>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </>
    );
  }

  // Native (iOS/Android)
  return (
    <View style={styles.container}>
      <TouchableWithoutFeedback onPress={onClose} accessibilityLabel="Close history">
        <Animated.View style={[styles.backdrop, { opacity: fadeAnim }]} />
      </TouchableWithoutFeedback>

      <Animated.View style={[styles.panel, { transform: [{ translateX: slideAnim }] }]}>
        <View style={[styles.header, { paddingTop: Math.max(insets.top + 12, 48) }]}>
          <Text style={styles.title} accessibilityRole="header">Chat History</Text>
          <PressableScale
            onPress={onClose}
            style={styles.closeBtn}
            accessibilityLabel="Close"
            accessibilityRole="button"
          >
            <Ionicons name="close" size={18} color={COLORS.textPrimary} />
          </PressableScale>
        </View>

        <PressableScale
          onPress={handleNewChat}
          style={styles.newBtn}
          accessibilityLabel="New Chat"
          accessibilityRole="button"
        >
          <View style={styles.newIconWrap}>
            <Ionicons name="add" size={22} color={COLORS.accent} />
          </View>
          <Text style={styles.newText}>New Chat</Text>
        </PressableScale>

        <ScrollView style={styles.listArea} contentContainerStyle={styles.listContent}>
          {conversations.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="chatbubbles-outline" size={48} color={COLORS.textMuted} style={{ opacity: 0.3 }} />
              <Text style={styles.emptyTitle}>No conversations yet</Text>
              <Text style={styles.emptyDesc}>Start a new chat and it will appear here</Text>
            </View>
          ) : (
            conversations.map((convo) => {
              const isActive = activeId === convo.id;
              return (
                <PressableScale
                  key={convo.id}
                  onPress={() => handleSelect(convo.id)}
                  style={[styles.item, isActive && styles.itemActive]}
                  accessibilityLabel={convo.title}
                  accessibilityRole="button"
                  accessibilityState={{ selected: isActive }}
                >
                  <View style={[styles.itemIcon, isActive && styles.itemIconActive]}>
                    <Ionicons
                      name="chatbubble-outline"
                      size={18}
                      color={isActive ? COLORS.accent : COLORS.textMuted}
                    />
                  </View>
                  <View style={styles.itemContent}>
                    <Text style={[styles.itemTitle, isActive && styles.itemTitleActive]} numberOfLines={1}>
                      {convo.title}
                    </Text>
                    <Text style={styles.itemTime}>{formatConversationTime(convo.updatedAt)}</Text>
                  </View>
                  <PressableScale
                    onPress={() => handleDelete(convo.id)}
                    style={styles.deleteBtn}
                    accessibilityLabel="Delete conversation"
                    accessibilityRole="button"
                  >
                    <Ionicons name="close" size={14} color={COLORS.textMuted} />
                  </PressableScale>
                </PressableScale>
              );
            })
          )}
        </ScrollView>
      </Animated.View>
    </View>
  );
});

const styles = StyleSheet.create({
  container: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    zIndex: 998,
    flexDirection: 'row',
  },
  backdrop: {
    flex: 1,
    backgroundColor: COLORS.overlay,
  },
  panel: {
    position: 'absolute',
    top: 0,
    left: 0,
    bottom: 0,
    width: '82%',
    maxWidth: 340,
    backgroundColor: COLORS.background,
    borderRightWidth: 1,
    borderRightColor: COLORS.borderLight,
    ...SHADOWS.xl,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 14,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
  },
  title: {
    color: COLORS.textPrimary,
    fontFamily: FONT_FAMILIES.heading,
    fontSize: 20,
    fontWeight: '700',
    letterSpacing: 0.3,
  },
  closeBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    margin: 12,
    padding: 14,
    borderRadius: 14,
    backgroundColor: COLORS.accentMuted,
    borderWidth: 1,
    borderColor: COLORS.accentBorder,
  },
  newIconWrap: {
    width: 38,
    height: 38,
    borderRadius: 10,
    backgroundColor: 'rgba(246, 59, 5, 0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  newText: {
    color: COLORS.accent,
    fontSize: 15,
    fontWeight: '700',
    letterSpacing: 0.2,
  },
  listArea: {
    flex: 1,
  },
  listContent: {
    padding: 4,
    paddingHorizontal: 12,
    paddingBottom: 20,
  },
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingTop: 48,
    paddingHorizontal: 20,
  },
  emptyTitle: {
    color: COLORS.textSecondary,
    fontSize: 16,
    fontWeight: '600',
    marginTop: 16,
  },
  emptyDesc: {
    color: COLORS.textMuted,
    fontSize: 13,
    lineHeight: 18,
    marginTop: 6,
    textAlign: 'center',
  },
  item: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 12,
    marginBottom: 4,
    borderWidth: 1,
    borderColor: 'transparent',
  },
  itemActive: {
    backgroundColor: COLORS.accentMuted,
    borderColor: COLORS.accentBorder,
  },
  itemIcon: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: COLORS.surfaceLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
  itemIconActive: {
    backgroundColor: 'rgba(246, 59, 5, 0.18)',
  },
  itemContent: {
    flex: 1,
    minWidth: 0,
  },
  itemTitle: {
    color: COLORS.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    lineHeight: 18,
  },
  itemTitleActive: {
    color: COLORS.accent,
  },
  itemTime: {
    color: COLORS.textMuted,
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },
  deleteBtn: {
    width: 44,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
