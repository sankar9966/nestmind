
import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useLocalSearchParams, useRouter } from 'expo-router';

import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import {
  ConversationRoomInfo,
  fetchListingsForUsers,
  formatRoomSummary,
  resolveConversationRoom,
} from '@/lib/conversations';

type ChatMessage = {
  id: string;
  conversation_id: string;
  sender_id: string;
  content: string;
  is_read: boolean;
  created_at: string;
};

export default function ChatScreen() {
  const router = useRouter();
  const { id, listingId } = useLocalSearchParams<{
    id: string;
    listingId?: string;
  }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<ChatMessage> | null>(null);

  const userId = user?.id;

  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomInfo, setRoomInfo] = useState<ConversationRoomInfo | null>(null);
  const [messageText, setMessageText] = useState('');
  const [loading, setLoading] = useState(Boolean(id && userId));
  const [sending, setSending] = useState(false);
  const [androidKeyboardHeight, setAndroidKeyboardHeight] = useState(0);

  useEffect(() => {
    if (Platform.OS !== 'android') return;

    const showSub = Keyboard.addListener('keyboardDidShow', (event) => {
      setAndroidKeyboardHeight(event.endCoordinates.height);
      setTimeout(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      }, 60);
    });
    const hideSub = Keyboard.addListener('keyboardDidHide', () => {
      setAndroidKeyboardHeight(0);
    });

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  useEffect(() => {
    if (!id || !userId) {
      return;
    }

    let active = true;

    const loadMessages = async () => {
      try {
        const { data, error } = await supabase
          .from('messages')
          .select('*')
          .eq('conversation_id', id)
          .order('created_at', { ascending: true });

        if (error) throw error;
        if (!active) return;

        setMessages((data || []) as ChatMessage[]);
      } catch (error: any) {
        if (active) {
          Alert.alert('Error', error.message || 'Could not load messages.');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void loadMessages();

    const loadRoomDetails = async () => {
      try {
        if (listingId) {
          const { data } = await supabase
            .from('listings')
            .select('id, owner_id, title, rent, area, city')
            .eq('id', listingId)
            .maybeSingle();
          if (active && data) {
            setRoomInfo(data as ConversationRoomInfo);
            return;
          }
        }

        const { data: convo } = await supabase
          .from('conversations')
          .select('participant_a, participant_b')
          .eq('id', id)
          .maybeSingle();

        if (!active || !convo) return;

        const listingsByOwner = await fetchListingsForUsers([
          convo.participant_a,
          convo.participant_b,
        ]);
        if (!active) return;

        setRoomInfo(
          resolveConversationRoom(
            convo.participant_a,
            convo.participant_b,
            userId,
            listingsByOwner
          )
        );
      } catch {
        // Non-critical: header falls back to "Chat"
      }
    };

    void loadRoomDetails();

    const channel = supabase
      .channel(`chat-${id}`)
      .on(
        'postgres_changes',
        {
          event: 'INSERT',
          schema: 'public',
          table: 'messages',
          filter: `conversation_id=eq.${id}`,
        },
        (payload) => {
          const newMessage = payload.new as ChatMessage;

          setMessages((current) => {
            if (current.some((item) => item.id === newMessage.id)) {
              return current;
            }

            return [...current, newMessage];
          });
        }
      )
      .subscribe();

    return () => {
      active = false;
      supabase.removeChannel(channel);
    };
  }, [id, userId, listingId]);

  const sendMessage = async () => {
    const text = messageText.trim();

    if (!text || !user || !id || sending) return;

    setSending(true);

    try {
      const { data, error } = await supabase
        .from('messages')
        .insert({
          conversation_id: id,
          sender_id: user.id,
          content: text,
          is_read: false,
        })
        .select()
        .single();

      if (error) throw error;

      setMessages((current) => {
        if (current.some((item) => item.id === data.id)) {
          return current;
        }

        return [...current, data as ChatMessage];
      });

      setMessageText('');
    } catch (error: any) {
      Alert.alert('Message failed', error.message);
    } finally {
      setSending(false);
    }
  };

  const handleWebKeyPress: NonNullable<
    React.ComponentProps<typeof TextInput>['onKeyPress']
  > = (event) => {
    if (Platform.OS !== 'web') return;

    const nativeEvent = event.nativeEvent as { key?: string; shiftKey?: boolean };
    const isShift =
      Boolean((event as unknown as { shiftKey?: boolean }).shiftKey) ||
      Boolean(nativeEvent.shiftKey);

    if (nativeEvent.key === 'Enter' && !isShift) {
      event.preventDefault?.();
      void sendMessage();
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMine = item.sender_id === user?.id;

    return (
      <View
        style={[
          styles.messageRow,
          isMine ? styles.myMessageRow : styles.theirMessageRow,
        ]}
      >
        <View
          style={[
            styles.messageBubble,
            isMine ? styles.myBubble : styles.theirBubble,
          ]}
        >
          <Text style={styles.messageText}>{item.content}</Text>
          <Text style={styles.messageTime}>
            {new Date(item.created_at).toLocaleTimeString([], {
              hour: '2-digit',
              minute: '2-digit',
            })}
          </Text>
        </View>
      </View>
    );
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A5B4FC" />
        <Text style={styles.loadingText}>Loading messages...</Text>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      style={[
        styles.container,
        Platform.OS === 'android' && androidKeyboardHeight > 0
          ? { paddingBottom: androidKeyboardHeight }
          : null,
      ]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 0 : 0}
    >
      <View
        style={[
          styles.header,
          { paddingTop: Math.max(insets.top + 8, Spacing.lg) },
        ]}
      >
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backText}>‹ Back</Text>
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.headerTitle} numberOfLines={1}>
            {roomInfo?.title || 'Chat'}
          </Text>
          {roomInfo ? (
            <Text style={styles.headerSubtitle} numberOfLines={1}>
              {formatRoomSummary(roomInfo)}
            </Text>
          ) : null}
        </View>
        <View style={{ width: 50 }} />
      </View>

      <FlatList
        ref={flatListRef}
        data={messages}
        keyExtractor={(item) => item.id}
        renderItem={renderMessage}
        contentContainerStyle={styles.messagesList}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() =>
          flatListRef.current?.scrollToEnd({ animated: true })
        }
        ListEmptyComponent={
          <Text style={styles.emptyText}>
            No messages yet. Say hello! 👋
          </Text>
        }
      />

      <View
        style={[
          styles.inputContainer,
          {
            paddingBottom:
              androidKeyboardHeight > 0
                ? Spacing.sm
                : Math.max(insets.bottom, Spacing.md),
          },
        ]}
      >
        <TextInput
          style={styles.input}
          value={messageText}
          onChangeText={setMessageText}
          onKeyPress={handleWebKeyPress}
          placeholder="Type a message..."
          placeholderTextColor="#94A3B8"
          multiline
          maxLength={2000}
        />

        <TouchableOpacity
          style={[
            styles.sendButton,
            (!messageText.trim() || sending) && styles.disabledButton,
          ]}
          onPress={sendMessage}
          disabled={!messageText.trim() || sending}
        >
          <Text style={styles.sendButtonText}>
            {sending ? '...' : 'Send'}
          </Text>
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  loadingText: {
    color: Colors.textSecondary,
    marginTop: 12,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: Spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: '#334155',
  },
  backText: {
    color: '#A5B4FC',
    fontSize: 16,
    fontWeight: '600',
  },
  headerCenter: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
  },
  headerTitle: {
    color: '#F8FAFC',
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
  },
  headerSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.xs,
    marginTop: 2,
  },
  messagesList: {
    padding: Spacing.lg,
    flexGrow: 1,
    justifyContent: 'flex-end',
  },
  messageRow: {
    flexDirection: 'row',
    marginBottom: 12,
  },
  myMessageRow: {
    justifyContent: 'flex-end',
  },
  theirMessageRow: {
    justifyContent: 'flex-start',
  },
  messageBubble: {
    maxWidth: '80%',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderRadius: 16,
  },
  myBubble: {
    backgroundColor: '#6366F1',
    borderBottomRightRadius: 4,
  },
  theirBubble: {
    backgroundColor: '#334155',
    borderBottomLeftRadius: 4,
  },
  messageText: {
    color: '#FFFFFF',
    fontSize: 15,
    lineHeight: 21,
  },
  messageTime: {
    color: '#CBD5E1',
    fontSize: 10,
    textAlign: 'right',
    marginTop: 5,
  },
  emptyText: {
    color: Colors.textSecondary,
    textAlign: 'center',
    marginVertical: 20,
  },
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    padding: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: '#334155',
    gap: 10,
  },
  input: {
    flex: 1,
    minHeight: 45,
    maxHeight: 120,
    backgroundColor: '#1E293B',
    color: '#FFFFFF',
    borderRadius: 14,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontSize: 15,
  },
  sendButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 12,
    justifyContent: 'center',
  },
  disabledButton: {
    opacity: 0.5,
  },
  sendButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
});
