
import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';

import { useLocalSearchParams, useRouter } from 'expo-router';

import { Colors, FontSizes, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { getValidImageUrls, SafeListingImage } from '@/lib/images';

type Listing = {
  id: string;
  owner_id: string;
  title: string;
  description: string | null;
  city: string;
  area: string;
  rent: number;
  deposit: number | null;
  room_type: string;
  furnishing: string;
  images: string[] | string | null;
  amenities: string[] | null;
  available_from?: string;
};

export default function RoomDetailsScreen() {
  const router = useRouter();

  const { id } = useLocalSearchParams<{
    id: string;
  }>();

  const { user } = useAuth();

  const [room, setRoom] = useState<Listing | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMessage, setErrorMessage] = useState('');
  const [openingChat, setOpeningChat] = useState(false);
  const [isFavorited, setIsFavorited] = useState(false);

  const roomId = Array.isArray(id) ? id[0] : id;
  const userId = user?.id;

  useEffect(() => {
    const fetchRoomDetails = async () => {
      if (!roomId) {
        setErrorMessage('Room ID is missing.');
        setIsLoading(false);
        return;
      }

      try {
        setErrorMessage('');

        const { data, error } = await supabase
          .from('listings')
          .select(
            'id, owner_id, title, description, city, area, rent, deposit, room_type, furnishing, images, amenities, available_from'
          )
          .eq('id', roomId)
          .eq('is_active', true)
          .single();

        if (error) {
          throw error;
        }

        setRoom(data as Listing);

        if (userId) {
          const { data: favData } = await supabase
            .from('favorites')
            .select('id')
            .eq('user_id', userId)
            .eq('listing_id', roomId)
            .maybeSingle();
          setIsFavorited(Boolean(favData));
        }
      } catch (error: any) {
        console.error('Room details error:', error);

        setErrorMessage(
          error?.message ||
            'Could not load room details.'
        );
      } finally {
        setIsLoading(false);
      }
    };

    void fetchRoomDetails();
  }, [roomId, userId]);

  const handleToggleFavorite = async () => {
    if (!userId || !room) {
      Alert.alert('Login Required', 'Please log in to save favorites.');
      return;
    }

    const next = !isFavorited;
    setIsFavorited(next);
    try {
      if (next) {
        const { error } = await supabase
          .from('favorites')
          .insert({ user_id: userId, listing_id: room.id });
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('user_id', userId)
          .eq('listing_id', room.id);
        if (error) throw error;
      }
    } catch (error: any) {
      setIsFavorited(!next);
      Alert.alert('Error', error?.message || 'Could not update favorite.');
    }
  };

  const handleMessageOwner = async () => {
    if (!user) {
      Alert.alert(
        'Login Required',
        'Please login to message the owner.'
      );
      return;
    }

    if (!room) {
      Alert.alert('Error', 'Room details are not available.');
      return;
    }

    if (!room.owner_id) {
      Alert.alert(
        'Owner unavailable',
        'This listing does not have an owner ID.'
      );
      return;
    }

    if (user.id === room.owner_id) {
      Alert.alert(
        'Your Listing',
        'You cannot message yourself.'
      );
      return;
    }

    if (openingChat) return;

    setOpeningChat(true);

    try {
      // Keep the participant order consistent.
      const participantA =
        user.id < room.owner_id
          ? user.id
          : room.owner_id;

      const participantB =
        user.id < room.owner_id
          ? room.owner_id
          : user.id;

      // Find existing conversation.
      const { data: existingConversation, error: findError } =
        await supabase
          .from('conversations')
          .select('id')
          .eq('participant_a', participantA)
          .eq('participant_b', participantB)
          .maybeSingle();

      if (findError) {
        throw findError;
      }

      let conversationId: string | null =
        existingConversation?.id ?? null;

      // Create a conversation if one does not exist.
      if (!conversationId) {
        const { data: newConversation, error: createError } =
          await supabase
            .from('conversations')
            .insert({
              participant_a: participantA,
              participant_b: participantB,
            })
            .select('id')
            .single();

        if (createError) {
          // Check if another request created it simultaneously.
          const { data: retryConversation, error: retryError } =
            await supabase
              .from('conversations')
              .select('id')
              .eq('participant_a', participantA)
              .eq('participant_b', participantB)
              .maybeSingle();

          if (retryError || !retryConversation) {
            throw createError;
          }

          conversationId = retryConversation.id;
        } else {
          conversationId = newConversation.id;
        }
      }

      if (!conversationId) {
        throw new Error(
          'Conversation ID was not created.'
        );
      }

      // Navigate to the dynamic chat route.
      router.push({
        pathname: '/chat/[id]',
        params: {
          id: conversationId,
          listingId: room.id,
        },
      });
    } catch (error: any) {
      console.error('Open chat error:', error);

      Alert.alert(
        'Could not open chat',
        error?.message ||
          'Please try again.'
      );
    } finally {
      setOpeningChat(false);
    }
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color="#A5B4FC"
        />

        <Text style={styles.message}>
          Loading room details...
        </Text>
      </View>
    );
  }

  if (!room || errorMessage) {
    return (
      <View style={styles.center}>
        <Text style={styles.emptyEmoji}>
          🏠
        </Text>

        <Text style={styles.errorTitle}>
          Room not found
        </Text>

        <Text style={styles.message}>
          {errorMessage ||
            'This room may no longer be available.'}
        </Text>

        <TouchableOpacity
          style={styles.backButton}
          onPress={() => router.back()}
        >
          <Text style={styles.backButtonText}>
            Go Back
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  const imageUrls = getValidImageUrls(room.images);

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.topBar}>
        <TouchableOpacity
          onPress={() => (router.canGoBack() ? router.back() : router.replace('/(tabs)/discover'))}
          style={styles.backLink}
        >
          <Text style={styles.backLinkText}>
            ‹ Back to Rooms
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={handleToggleFavorite}
          style={styles.favPill}
        >
          <Text style={styles.favPillText}>
            {isFavorited ? '❤️ Saved' : '🤍 Save'}
          </Text>
        </TouchableOpacity>
      </View>

      {/* Room Photos */}
      {imageUrls.length > 0 ? (
        <FlatList
          data={imageUrls}
          horizontal
          pagingEnabled
          showsHorizontalScrollIndicator={false}
          keyExtractor={(image, index) =>
            `${image}-${index}`
          }
          renderItem={({ item }) => (
            <SafeListingImage
              uri={item}
              imageStyle={styles.roomImage}
              placeholderStyle={[styles.roomImage, styles.imagePlaceholderInline]}
              placeholderText="Photo unavailable"
              emojiStyle={styles.placeholderEmoji}
              textStyle={styles.placeholderText}
            />
          )}
        />
      ) : (
        <View style={styles.imagePlaceholder}>
          <Text style={styles.placeholderEmoji}>
            🏠
          </Text>

          <Text style={styles.placeholderText}>
            No room photos available
          </Text>
        </View>
      )}

      {/* Room Information */}
      <View style={styles.detailsCard}>
        <Text style={styles.rent}>
          ₹{Number(room.rent).toLocaleString('en-IN')}
          <Text style={styles.perMonth}>
            {' '} / month
          </Text>
        </Text>

        <Text style={styles.title}>
          {room.title}
        </Text>

        <Text style={styles.location}>
          📍 {room.area}, {room.city}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>
          Room Information
        </Text>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>
            Room Type
          </Text>

          <Text style={styles.infoValue}>
            {room.room_type === 'private'
              ? 'Private Room'
              : 'Shared Room'}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>
            Furnishing
          </Text>

          <Text style={styles.infoValue}>
            {room.furnishing ? room.furnishing.replace('_', ' ') : 'Not specified'}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>
            Monthly Rent
          </Text>

          <Text style={styles.infoValue}>
            ₹{Number(room.rent).toLocaleString('en-IN')}
          </Text>
        </View>

        <View style={styles.infoRow}>
          <Text style={styles.infoLabel}>
            Deposit
          </Text>

          <Text style={styles.infoValue}>
            {room.deposit != null
              ? `₹${Number(room.deposit).toLocaleString('en-IN')}`
              : 'Not specified'}
          </Text>
        </View>

        {room.available_from ? (
          <View style={styles.infoRow}>
            <Text style={styles.infoLabel}>
              Available From
            </Text>

            <Text style={styles.infoValue}>
              {room.available_from}
            </Text>
          </View>
        ) : null}

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>
          Description
        </Text>

        <Text style={styles.description}>
          {room.description ||
            'No description has been added for this room.'}
        </Text>

        <View style={styles.divider} />

        <Text style={styles.sectionTitle}>
          Amenities
        </Text>

        {room.amenities &&
        room.amenities.length > 0 ? (
          <View style={styles.amenitiesContainer}>
            {room.amenities.map((amenity, index) => (
              <View
                key={`${amenity}-${index}`}
                style={styles.amenity}
              >
                <Text style={styles.amenityText}>
                  ✓ {amenity}
                </Text>
              </View>
            ))}
          </View>
        ) : (
          <Text style={styles.description}>
            No amenities listed.
          </Text>
        )}

        {/* Message Owner */}
        <TouchableOpacity
          style={[
            styles.messageOwnerButton,
            openingChat && styles.disabledButton,
          ]}
          onPress={handleMessageOwner}
          disabled={openingChat}
        >
          <Text style={styles.messageOwnerButtonText}>
            {openingChat
              ? 'Opening Chat...'
              : '💬 Message Owner'}
          </Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  content: {
    paddingBottom: 40,
  },

  backLink: {
    paddingVertical: Spacing.sm,
  },
  topBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },
  favPill: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  favPillText: {
    color: '#F8FAFC',
    fontSize: 13,
    fontWeight: '600',
  },
  imagePlaceholderInline: {
    justifyContent: 'center',
    alignItems: 'center',
  },

  backLinkText: {
    color: '#A5B4FC',
    fontSize: 16,
    fontWeight: '600',
  },

  roomImage: {
    width: 340,
    height: 260,
    marginHorizontal: 6,
    borderRadius: 16,
    backgroundColor: '#334155',
  },

  imagePlaceholder: {
    height: 260,
    marginHorizontal: Spacing.lg,
    borderRadius: 16,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },

  placeholderEmoji: {
    fontSize: 60,
  },

  placeholderText: {
    color: '#CBD5E1',
    fontSize: 15,
    marginTop: 10,
  },

  detailsCard: {
    backgroundColor: '#1E293B',
    margin: Spacing.lg,
    padding: Spacing.lg,
    borderRadius: 16,
  },

  rent: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#A5B4FC',
  },

  perMonth: {
    fontSize: 15,
    fontWeight: 'normal',
    color: '#CBD5E1',
  },

  title: {
    fontSize: 23,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginTop: 12,
  },

  location: {
    fontSize: 15,
    color: '#CBD5E1',
    marginTop: 8,
  },

  divider: {
    height: 1,
    backgroundColor: '#334155',
    marginVertical: 20,
  },

  sectionTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginBottom: 14,
  },

  infoRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
    gap: 12,
  },

  infoLabel: {
    fontSize: 14,
    color: '#94A3B8',
    flex: 1,
  },

  infoValue: {
    fontSize: 14,
    color: '#F8FAFC',
    fontWeight: '600',
    textAlign: 'right',
    flex: 1,
    textTransform: 'capitalize',
  },

  description: {
    fontSize: 15,
    color: '#CBD5E1',
    lineHeight: 24,
  },

  amenitiesContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },

  amenity: {
    backgroundColor: '#334155',
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
  },

  amenityText: {
    color: '#A5B4FC',
    fontSize: 13,
  },

  messageOwnerButton: {
    backgroundColor: '#6366F1',
    padding: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 24,
  },

  messageOwnerButtonText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },

  disabledButton: {
    opacity: 0.6,
  },

  center: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },

  emptyEmoji: {
    fontSize: 60,
    marginBottom: 15,
  },

  errorTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#F8FAFC',
  },

  message: {
    color: Colors.textSecondary,
    fontSize: FontSizes.base,
    textAlign: 'center',
    marginTop: 12,
  },

  backButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 24,
    paddingVertical: 14,
    borderRadius: 12,
    marginTop: 20,
  },

  backButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: 'bold',
  },
});
