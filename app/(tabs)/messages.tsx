
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import {
  ConversationRoomInfo,
  fetchListingsForUsers,
  formatRoomSummary,
  resolveConversationRoom,
} from '@/lib/conversations';

type Conversation = {
  id: string;
  participant_a: string;
  participant_b: string;
  created_at: string;
  room: ConversationRoomInfo | null;
};

export default function MessagesScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const userId = user?.id;

  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchConversations = useCallback(async () => {
    if (!userId) {
      setConversations([]);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase
        .from('conversations')
        .select('id, participant_a, participant_b, created_at')
        .or(
          `participant_a.eq.${userId},participant_b.eq.${userId}`
        )
        .order('created_at', { ascending: false });

      if (error) throw error;

      const rows = data || [];
      const participantIds = rows.flatMap((c) => [c.participant_a, c.participant_b]);
      const listingsByOwner = await fetchListingsForUsers(participantIds);

      const enriched: Conversation[] = rows.map((c) => ({
        ...c,
        room: resolveConversationRoom(
          c.participant_a,
          c.participant_b,
          userId,
          listingsByOwner
        ),
      }));

      setConversations(enriched);
    } catch (error: any) {
      console.error('Conversations error:', error.message);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      void fetchConversations();
    }, [fetchConversations])
  );

  useEffect(() => {
    if (!userId) return;

    const channel = supabase
      .channel(`conversation-list-${userId}`)
      .on(
        'postgres_changes',
        {
          event: '*',
          schema: 'public',
          table: 'conversations',
        },
        () => {
          void fetchConversations();
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [userId, fetchConversations]);

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color="#A5B4FC" />
        <Text style={styles.subtitle}>Loading conversations...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>💬 Messages</Text>

      <FlatList
        data={conversations}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <View style={styles.emptyContainer}>
            <Text style={styles.emptyEmoji}>💬</Text>
            <Text style={styles.emptyTitle}>No conversations yet</Text>
            <Text style={styles.subtitle}>
              Message a room owner to start a conversation.
            </Text>
          </View>
        }
        renderItem={({ item }) => {
          const otherUser =
            item.participant_a === user?.id
              ? item.participant_b
              : item.participant_a;
          const roomTitle = item.room?.title || 'Conversation';
          const roomSubtitle = item.room
            ? formatRoomSummary(item.room)
            : `User: ${otherUser.slice(0, 8)}...`;

          return (
            <TouchableOpacity
              style={styles.conversation}
              onPress={() =>
                router.push({
                  pathname: '/chat/[id]',
                  params: {
                    id: item.id,
                    ...(item.room?.id ? { listingId: item.room.id } : {}),
                  },
                })
              }
            >
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>🏠</Text>
              </View>

              <View style={styles.conversationInfo}>
                <Text style={styles.conversationTitle} numberOfLines={1}>
                  {roomTitle}
                </Text>
                <Text style={styles.conversationSubtitle} numberOfLines={1}>
                  {roomSubtitle}
                </Text>
              </View>

              <Text style={styles.arrow}>›</Text>
            </TouchableOpacity>
          );
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    padding: Spacing.lg,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.background,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
  },
  list: {
    flexGrow: 1,
  },
  conversation: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    padding: 16,
    borderRadius: 14,
    marginBottom: 12,
  },
  avatar: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  avatarText: {
    fontSize: 24,
  },
  conversationInfo: {
    flex: 1,
  },
  conversationTitle: {
    color: '#F8FAFC',
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 4,
  },
  conversationSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.sm,
    textAlign: 'center',
    marginTop: 8,
  },
  arrow: {
    color: '#A5B4FC',
    fontSize: 28,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 30,
  },
  emptyEmoji: {
    fontSize: 50,
    marginBottom: 12,
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
  },
});
