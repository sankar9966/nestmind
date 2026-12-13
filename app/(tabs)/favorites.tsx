import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  FlatList,
  RefreshControl,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';
import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { getValidImageUrls, SafeListingImage } from '@/lib/images';

type Listing = {
  id: string;
  title: string | null;
  description: string | null;
  city: string | null;
  area: string | null;
  rent: number | null;
  room_type: string | null;
  furnishing: string | null;
  images: string[] | null;
};

type FavoriteRow = {
  listing_id: string;
  listings: Listing | null;
};

export default function FavoritesScreen() {
  const router = useRouter();
  const { session } = useAuth();
  const userId = session?.user?.id;
  const [listings, setListings] = useState<Listing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const loadFavorites = useCallback(async () => {
    if (!userId) {
      setListings([]);
      setLoading(false);
      return;
    }

    setError('');

    const { data, error: fetchError } = await supabase
      .from('favorites')
      .select(`
        listing_id,
        listings (
          id,
          title,
          description,
          city,
          area,
          rent,
          room_type,
          furnishing,
          images
        )
      `)
      .eq('user_id', userId);

    if (fetchError) {
      setError(fetchError.message);
      setListings([]);
    } else {
      const favoriteListings = (data as unknown as FavoriteRow[])
        .map((item) => item.listings)
        .filter((listing): listing is Listing => listing !== null);

      setListings(favoriteListings);
    }

    setLoading(false);
    setRefreshing(false);
  }, [userId]);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      loadFavorites();
    }, [loadFavorites])
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadFavorites();
  };

  const handleRemoveFavorite = async (listingId: string) => {
    if (!userId) return;
    setListings((prev) => prev.filter((item) => item.id !== listingId));
    try {
      const { error: deleteError } = await supabase
        .from('favorites')
        .delete()
        .eq('user_id', userId)
        .eq('listing_id', listingId);
      if (deleteError) throw deleteError;
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not remove favorite.');
      void loadFavorites();
    }
  };

  if (loading) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.helperText}>Loading favorites...</Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>❤️ Favorites</Text>
      <Text style={styles.subtitle}>Your saved rooms and listings</Text>

      {error ? (
        <Text style={styles.errorText}>Could not load favorites: {error}</Text>
      ) : listings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyIcon}>♡</Text>
          <Text style={styles.emptyTitle}>No favorites yet</Text>
          <Text style={styles.emptyText}>
            Save a listing from Discover to see it here.
          </Text>
        </View>
      ) : (
        <FlatList
          data={listings}
          keyExtractor={(item) => item.id}
          contentContainerStyle={styles.listContent}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          renderItem={({ item }) => {
            const imageUrl = getValidImageUrls(item.images)[0];

            return (
              <TouchableOpacity
                style={styles.card}
                activeOpacity={0.85}
                onPress={() => router.push({ pathname: '/rooms/[id]', params: { id: item.id } })}
              >
                <SafeListingImage
                  uri={imageUrl}
                  imageStyle={styles.image}
                  placeholderStyle={[styles.image, styles.imagePlaceholder]}
                  placeholderText="No image"
                  textStyle={styles.placeholderText}
                />

                <View style={styles.cardContent}>
                  <View style={styles.cardHeaderRow}>
                    <Text style={styles.listingTitle} numberOfLines={1}>
                      {item.title || 'Room listing'}
                    </Text>
                    <TouchableOpacity
                      onPress={() => handleRemoveFavorite(item.id)}
                      style={styles.removeBtn}
                      hitSlop={8}
                    >
                      <Text style={styles.removeBtnText}>Remove</Text>
                    </TouchableOpacity>
                  </View>

                  <Text style={styles.location}>
                    {[item.area, item.city].filter(Boolean).join(', ') ||
                      'Location not specified'}
                  </Text>

                  {item.rent != null && (
                    <Text style={styles.rent}>
                      ₹{Number(item.rent).toLocaleString('en-IN')} / month
                    </Text>
                  )}

                  <Text style={styles.details}>
                    {[item.room_type, item.furnishing]
                      .filter(Boolean)
                      .join(' • ')}
                  </Text>
                </View>
              </TouchableOpacity>
            );
          }}
        />
      )}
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
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.xs,
  },
  subtitle: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    marginBottom: Spacing.lg,
  },
  helperText: {
    marginTop: Spacing.sm,
    color: Colors.textSecondary,
  },
  errorText: {
    color: '#D32F2F',
    marginTop: Spacing.md,
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: Spacing.lg,
  },
  emptyIcon: {
    fontSize: 48,
    color: Colors.textSecondary,
    marginBottom: Spacing.md,
  },
  emptyTitle: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
  },
  emptyText: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
  },
  listContent: {
    paddingBottom: Spacing.lg,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: 12,
    overflow: 'hidden',
    marginBottom: Spacing.md,
  },
  image: {
    width: '100%',
    height: 170,
  },
  imagePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.border,
  },
  placeholderText: {
    color: Colors.textSecondary,
  },
  cardContent: {
    padding: Spacing.md,
  },
  cardHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: 8,
  },
  removeBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  removeBtnText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: FontWeights.bold,
  },
  listingTitle: {
    flex: 1,
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
  },
  location: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
  rent: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
    color: Colors.primary,
    marginTop: Spacing.sm,
  },
  details: {
    fontSize: FontSizes.sm,
    color: Colors.textSecondary,
    marginTop: Spacing.xs,
  },
});