
import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';

import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { getValidImageUrls, SafeListingImage } from '@/lib/images';

type Listing = {
  id: string;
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
};

export default function ListingsScreen() {
  const router = useRouter();

  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState('');

  const fetchListings = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('listings')
        .select(
          'id, title, description, city, area, rent, deposit, room_type, furnishing, images, amenities'
        )
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) {
        throw error;
      }

      setErrorMessage('');
      setListings((data ?? []) as Listing[]);
    } catch (error) {
      console.error('Failed to fetch listings:', error);

      setErrorMessage(
        'Could not load rooms. Please try again.'
      );
    } finally {
      setIsLoading(false);
      setIsRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      void fetchListings();
    }, [fetchListings])
  );

  const handleRefresh = () => {
    setErrorMessage('');
    setIsRefreshing(true);
    void fetchListings();
  };

  const handleAddRoom = () => {
    router.push('/rooms/add-room');
  };

  const handleOpenDetails = (id: string) => {
    router.push({ pathname: '/rooms/[id]', params: { id } });
  };

  const renderListing = ({
    item,
  }: {
    item: Listing;
  }) => {
    const imageUrls = getValidImageUrls(item.images);
    const imageUrl = imageUrls[0];

    return (
      <TouchableOpacity
        style={styles.card}
        activeOpacity={0.85}
        onPress={() => handleOpenDetails(item.id)}
      >
        <SafeListingImage
          uri={imageUrl}
          imageStyle={styles.image}
          placeholderStyle={styles.imagePlaceholder}
          placeholderText="Room photo"
          emojiStyle={styles.placeholderEmoji}
          textStyle={styles.placeholderText}
        />

        <View style={styles.cardContent}>
          <Text style={styles.rent}>
            ₹{Number(item.rent).toLocaleString('en-IN')}
            <Text style={styles.perMonth}>
              {' '} / month
            </Text>
          </Text>

          <Text style={styles.listingTitle}>
            {item.title}
          </Text>

          <Text style={styles.location}>
            📍 {item.area}, {item.city}
          </Text>

          <Text style={styles.details}>
            {item.room_type} • {item.furnishing}
          </Text>

          {item.description ? (
            <Text
              style={styles.description}
              numberOfLines={3}
            >
              {item.description}
            </Text>
          ) : null}

          {item.amenities?.length ? (
            <Text
              style={styles.amenities}
              numberOfLines={2}
            >
              {item.amenities.join(' • ')}
            </Text>
          ) : null}

          <Text style={styles.viewDetails}>
            Tap to view details →
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  if (isLoading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={Colors.textPrimary}
        />

        <Text style={styles.message}>
          Loading rooms...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerTop}>
          <View style={styles.headerText}>
            <Text style={styles.heading}>
              🏠 Rooms
            </Text>

            <Text style={styles.subtitle}>
              Find a place that feels like home
            </Text>
          </View>

          <TouchableOpacity
            style={styles.addButton}
            onPress={handleAddRoom}
            activeOpacity={0.8}
          >
            <Text style={styles.addButtonText}>
              + Add Room
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {errorMessage ? (
        <View style={styles.center}>
          <Text style={styles.message}>
            {errorMessage}
          </Text>

          <Text
            style={styles.retry}
            onPress={fetchListings}
          >
            Tap here to retry
          </Text>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          renderItem={renderListing}
          contentContainerStyle={
            listings.length === 0
              ? styles.emptyList
              : styles.list
          }
          refreshControl={
            <RefreshControl
              refreshing={isRefreshing}
              onRefresh={handleRefresh}
            />
          }
          ListEmptyComponent={
            <View style={styles.center}>
              <Text style={styles.emptyEmoji}>
                🏡
              </Text>

              <Text style={styles.emptyTitle}>
                No rooms available yet
              </Text>

              <Text style={styles.message}>
                Room listings will appear here when
                someone adds a room.
              </Text>
            </View>
          }
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },

  header: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.lg,
    paddingBottom: Spacing.md,
  },

  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },

  headerText: {
    flex: 1,
  },

  heading: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
  },

  subtitle: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },

  addButton: {
    backgroundColor: '#6366F1',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    marginLeft: 10,
  },

  addButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: 'bold',
  },

  list: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },

  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    paddingHorizontal: Spacing.lg,
  },

  card: {
    backgroundColor: '#1E293B',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: Spacing.lg,
  },

  image: {
    width: '100%',
    height: 220,
    backgroundColor: '#334155',
  },

  imagePlaceholder: {
    height: 220,
    backgroundColor: '#334155',
    justifyContent: 'center',
    alignItems: 'center',
  },

  placeholderEmoji: {
    fontSize: 48,
  },

  placeholderText: {
    color: '#CBD5E1',
    marginTop: 8,
  },

  cardContent: {
    padding: Spacing.md,
  },

  rent: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#A5B4FC',
  },

  perMonth: {
    fontSize: 14,
    fontWeight: 'normal',
    color: '#CBD5E1',
  },

  listingTitle: {
    fontSize: 18,
    fontWeight: 'bold',
    color: '#F8FAFC',
    marginTop: 8,
  },

  location: {
    fontSize: 14,
    color: '#CBD5E1',
    marginTop: 6,
  },

  details: {
    fontSize: 14,
    color: '#CBD5E1',
    marginTop: 6,
  },

  description: {
    fontSize: 14,
    color: '#E2E8F0',
    marginTop: 10,
    lineHeight: 20,
  },

  amenities: {
    fontSize: 13,
    color: '#A5B4FC',
    marginTop: 10,
  },

  viewDetails: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 12,
  },

  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },

  message: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },

  retry: {
    color: '#A5B4FC',
    marginTop: Spacing.md,
    fontWeight: 'bold',
  },

  emptyEmoji: {
    fontSize: 52,
    marginBottom: Spacing.md,
  },

  emptyTitle: {
    fontSize: 20,
    fontWeight: 'bold',
    color: Colors.textPrimary,
    textAlign: 'center',
  },
});
