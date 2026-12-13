
import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useFocusEffect, useRouter } from 'expo-router';
import {
  Colors,
  FontSizes,
  FontWeights,
  Spacing,
} from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { getValidImageUrls, SafeListingImage } from '@/lib/images';

type Listing = {
  id: string;
  title: string;
  description?: string | null;
  city: string;
  area: string;
  rent: number;
  deposit?: number | null;
  room_type: string;
  furnishing: string;
  images?: string[] | string | null;
  amenities?: string[] | null;
  is_active: boolean;
  created_at?: string;
  owner_id?: string;
};

type Preferences = {
  user_id: string;
  preferred_city?: string | null;
  preferred_areas?: string[] | null;
  min_budget?: number | null;
  max_budget?: number | null;
  sleep_schedule?: string | null;
  cleanliness?: number | null;
  food_preference?: string | null;
  smoking?: string | null;
  drinking?: string | null;
  work_schedule?: string | null;
  noise_tolerance?: number | null;
  social_habits?: string | null;
  pets?: string | null;
  guests?: string | null;
  chores_split?: string | null;
  roommate_gender?: string | null;
  roommate_age_min?: number | null;
  roommate_age_max?: number | null;
};

type CompatibilityResult = {
  score: number;
  matched: number;
  total: number;
};

const ROOM_TYPE_OPTIONS = [
  { label: 'All', value: 'all' },
  { label: 'Private Room', value: 'private' },
  { label: 'Shared Room', value: 'shared' },
];

const SORT_OPTIONS = [
  { label: 'Newest', value: 'newest' },
  { label: 'Rent: Low → High', value: 'rent_asc' },
  { label: 'Rent: High → Low', value: 'rent_desc' },
] as const;

type SortOption = (typeof SORT_OPTIONS)[number]['value'];

function normalize(value?: string | null) {
  return value?.trim().toLowerCase() ?? '';
}

function compareText(
  first?: string | null,
  second?: string | null
): number | null {
  if (!normalize(first) || !normalize(second)) return null;
  return normalize(first) === normalize(second) ? 1 : 0;
}

function compareNumber(
  first?: number | null,
  second?: number | null
): number | null {
  if (first == null || second == null) return null;
  return first === second ? 1 : 0;
}

function calculateCompatibility(
  user: Preferences | null,
  owner: Preferences | null,
  listing: Listing
): CompatibilityResult | null {
  if (!user) return null;

  const comparisons: (number | null)[] = [];

  // Lifestyle compatibility
  comparisons.push(
    compareText(user.food_preference, owner?.food_preference)
  );
  comparisons.push(compareText(user.smoking, owner?.smoking));
  comparisons.push(compareText(user.drinking, owner?.drinking));
  comparisons.push(
    compareText(user.sleep_schedule, owner?.sleep_schedule)
  );
  comparisons.push(
    compareText(user.work_schedule, owner?.work_schedule)
  );
  comparisons.push(
    compareNumber(user.cleanliness, owner?.cleanliness)
  );

  // Budget compatibility: listing rent must be within the user's budget.
  if (user.min_budget != null || user.max_budget != null) {
    const minimum = user.min_budget ?? 0;
    const maximum = user.max_budget ?? Infinity;

    comparisons.push(
      listing.rent >= minimum && listing.rent <= maximum ? 1 : 0
    );
  }

  // Location compatibility
  const preferredCity = normalize(user.preferred_city);
  const listingCity = normalize(listing.city);

  if (preferredCity && listingCity) {
    comparisons.push(preferredCity === listingCity ? 1 : 0);
  }

  const validComparisons = comparisons.filter(
    (value): value is number => value !== null
  );

  if (validComparisons.length === 0) return null;

  const matched = validComparisons.reduce(
    (total, value) => total + value,
    0
  );

  return {
    score: Math.round((matched / validComparisons.length) * 100),
    matched,
    total: validComparisons.length,
  };
}

export default function DiscoverScreen() {
  const router = useRouter();

  const [listings, setListings] = useState<Listing[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [selectedRoomType, setSelectedRoomType] = useState('all');
  const [sortBy, setSortBy] = useState<SortOption>('newest');
  const [minRent, setMinRent] = useState('');
  const [maxRent, setMaxRent] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [favoriteIds, setFavoriteIds] = useState<Set<string>>(new Set());
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  const [myPreferences, setMyPreferences] =
    useState<Preferences | null>(null);

  const [ownerPreferences, setOwnerPreferences] = useState<
    Record<string, Preferences>
  >({});

  const [preferencesLoading, setPreferencesLoading] = useState(true);

  const fetchPreferences = useCallback(async (fetchedListings: Listing[]) => {
    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setCurrentUserId(null);
        setMyPreferences(null);
        setFavoriteIds(new Set());
        return;
      }

      setCurrentUserId(user.id);

      // Fetch current user's preferences & favorites in parallel
      const [
        { data: myData, error: myError },
        { data: favData },
      ] = await Promise.all([
        supabase
          .from('user_preferences')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle(),
        supabase
          .from('favorites')
          .select('listing_id')
          .eq('user_id', user.id)
          .not('listing_id', 'is', null),
      ]);

      if (myError) throw myError;

      setMyPreferences(myData as Preferences | null);
      setFavoriteIds(
        new Set(
          (favData || [])
            .map((row) => row.listing_id)
            .filter((id): id is string => Boolean(id))
        )
      );

      // Collect listing owners, excluding the current user
      const ownerIds = [
        ...new Set(
          fetchedListings
            .map((listing) => listing.owner_id)
            .filter(
              (id): id is string => Boolean(id) && id !== user.id
            )
        ),
      ];

      if (ownerIds.length === 0) {
        setOwnerPreferences({});
        return;
      }

      // Fetch preferences belonging to listing owners
      const { data: ownersData, error: ownersError } = await supabase
        .from('user_preferences')
        .select('*')
        .in('user_id', ownerIds);

      if (ownersError) throw ownersError;

      const preferenceMap: Record<string, Preferences> = {};

      (ownersData || []).forEach((preference) => {
        preferenceMap[preference.user_id] =
          preference as Preferences;
      });

      setOwnerPreferences(preferenceMap);
    } catch (error: any) {
      console.error('Preferences fetch error:', error);
    }
  }, []);

  const loadDiscoverData = useCallback(async () => {
    try {
      setErrorMessage('');
      const { data, error } = await supabase
        .from('listings')
        .select('*')
        .eq('is_active', true)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const fetchedListings = (data || []) as Listing[];
      setListings(fetchedListings);

      await fetchPreferences(fetchedListings);
    } catch (error: any) {
      console.error('Discover listings error:', error);
      setErrorMessage(error?.message || 'Could not load rooms. Please try again.');
    } finally {
      setIsLoading(false);
      setPreferencesLoading(false);
    }
  }, [fetchPreferences]);

  useFocusEffect(
    useCallback(() => {
      void loadDiscoverData();
    }, [loadDiscoverData])
  );

  const toggleFavorite = async (listingId: string) => {
    if (!currentUserId) {
      Alert.alert('Login required', 'Please log in to save favorites.');
      return;
    }

    const isFav = favoriteIds.has(listingId);
    setFavoriteIds((prev) => {
      const next = new Set(prev);
      if (isFav) next.delete(listingId);
      else next.add(listingId);
      return next;
    });

    try {
      if (isFav) {
        const { error } = await supabase
          .from('favorites')
          .delete()
          .eq('user_id', currentUserId)
          .eq('listing_id', listingId);
        if (error) throw error;
      } else {
        const { error } = await supabase
          .from('favorites')
          .insert({ user_id: currentUserId, listing_id: listingId });
        if (error) throw error;
      }
    } catch (error: any) {
      // Revert optimistic update on failure
      setFavoriteIds((prev) => {
        const next = new Set(prev);
        if (isFav) next.add(listingId);
        else next.delete(listingId);
        return next;
      });
      Alert.alert('Error', error?.message || 'Could not update favorite.');
    }
  };

  const filteredListings = useMemo(() => {
    const parsedMin = minRent.trim() ? Number(minRent.trim()) : 0;
    const parsedMax = maxRent.trim() ? Number(maxRent.trim()) : Infinity;
    const minimum = Number.isFinite(parsedMin) ? parsedMin : 0;
    const maximum = Number.isFinite(parsedMax) ? parsedMax : Infinity;

    const filtered = listings.filter((listing) => {
      const searchText = search.trim().toLowerCase();

      const matchesSearch =
        !searchText ||
        listing.city?.toLowerCase().includes(searchText) ||
        listing.area?.toLowerCase().includes(searchText) ||
        listing.title?.toLowerCase().includes(searchText);

      const listingRoomType = listing.room_type?.toLowerCase() || '';

      const matchesRoomType =
        selectedRoomType === 'all' ||
        listingRoomType === selectedRoomType;

      const matchesRent =
        listing.rent >= minimum && listing.rent <= maximum;

      return matchesSearch && matchesRoomType && matchesRent;
    });

    if (sortBy === 'rent_asc') {
      return [...filtered].sort((a, b) => a.rent - b.rent);
    }
    if (sortBy === 'rent_desc') {
      return [...filtered].sort((a, b) => b.rent - a.rent);
    }
    return filtered;
  }, [listings, search, selectedRoomType, minRent, maxRent, sortBy]);

  const openListing = (id: string) => {
    router.push({ pathname: '/rooms/[id]', params: { id } });
  };

  const renderListing = (listing: Listing) => {
    const imageUrl = getValidImageUrls(listing.images)[0];
    const isFavorited = favoriteIds.has(listing.id);

    const ownerPreference = listing.owner_id
      ? ownerPreferences[listing.owner_id] ?? null
      : null;

    const compatibility = calculateCompatibility(
      myPreferences,
      ownerPreference,
      listing
    );

    const isOwnListing =
      myPreferences?.user_id === listing.owner_id;

    return (
      <TouchableOpacity
        key={listing.id}
        style={styles.listingCard}
        activeOpacity={0.85}
        onPress={() => openListing(listing.id)}
      >
        <View style={styles.imageWrapper}>
          <SafeListingImage
            uri={imageUrl}
            imageStyle={styles.listingImage}
            placeholderStyle={styles.imagePlaceholder}
            emojiStyle={styles.placeholderEmoji}
            textStyle={styles.placeholderText}
          />
          <TouchableOpacity
            style={styles.favoriteButton}
            onPress={() => toggleFavorite(listing.id)}
            hitSlop={8}
          >
            <Text style={styles.favoriteIcon}>{isFavorited ? '❤️' : '🤍'}</Text>
          </TouchableOpacity>
        </View>

        <View style={styles.listingInfo}>
          <Text style={styles.listingTitle}>
            {listing.title}
          </Text>

          <Text style={styles.location}>
            📍 {listing.area}, {listing.city}
          </Text>

          <Text style={styles.rent}>
            ₹{Number(listing.rent).toLocaleString('en-IN')}
            <Text style={styles.perMonth}> / month</Text>
          </Text>

          <View style={styles.detailsRow}>
            <Text style={styles.detailTag}>
              {listing.room_type === 'private'
                ? 'Private Room'
                : 'Shared Room'}
            </Text>

            <Text style={styles.detailTag}>
              {listing.furnishing
                ?.replace('_', '-')
                .replace(/^./, (letter) => letter.toUpperCase())}
            </Text>
          </View>

          <View style={styles.compatibilityRow}>
            <Text style={styles.compatibilityLabel}>
              ✨ Compatibility
            </Text>

            {isOwnListing ? (
              <Text style={styles.preferencesNeeded}>
                Your listing
              </Text>
            ) : preferencesLoading ? (
              <ActivityIndicator size="small" color="#A5B4FC" />
            ) : compatibility ? (
              <Text style={styles.compatibilityScore}>
                {compatibility.score}% Match
              </Text>
            ) : (
              <Text style={styles.preferencesNeeded}>
                Add preferences
              </Text>
            )}
          </View>

          {compatibility && !isOwnListing && (
            <Text style={styles.matchDetails}>
              Based on {compatibility.total} available matching factors
            </Text>
          )}

          <Text style={styles.viewDetails}>
            View Room Details →
          </Text>
        </View>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <View style={styles.header}>
        <Text style={styles.heading}>🔍 Discover</Text>

        <Text style={styles.subtitle}>
          Find rooms and roommates that fit your lifestyle.
        </Text>
      </View>

      {/* Search */}
      <View style={styles.searchContainer}>
        <Text style={styles.searchIcon}>🔎</Text>

        <TextInput
          value={search}
          onChangeText={setSearch}
          placeholder="Search city, area or room"
          placeholderTextColor="#94A3B8"
          style={styles.searchInput}
        />
      </View>

      {/* Room type */}
      <Text style={styles.sectionTitle}>Room Type</Text>

      <View style={styles.propertyOptions}>
        {ROOM_TYPE_OPTIONS.map((option) => {
          const isSelected =
            selectedRoomType === option.value;

          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.propertyButton,
                isSelected && styles.selectedPropertyButton,
              ]}
              onPress={() =>
                setSelectedRoomType(option.value)
              }
            >
              <Text
                style={[
                  styles.propertyButtonText,
                  isSelected &&
                    styles.selectedPropertyButtonText,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Sort */}
      <Text style={styles.sectionTitle}>Sort By</Text>

      <View style={styles.propertyOptions}>
        {SORT_OPTIONS.map((option) => {
          const isSelected = sortBy === option.value;
          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.propertyButton,
                isSelected && styles.selectedPropertyButton,
              ]}
              onPress={() => setSortBy(option.value)}
            >
              <Text
                style={[
                  styles.propertyButtonText,
                  isSelected &&
                    styles.selectedPropertyButtonText,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Rent filter */}
      <Text style={styles.sectionTitle}>Monthly Rent</Text>

      <View style={styles.rentInputs}>
        <TextInput
          value={minRent}
          onChangeText={setMinRent}
          placeholder="Min ₹"
          placeholderTextColor="#94A3B8"
          keyboardType="numeric"
          style={styles.rentInput}
        />

        <Text style={styles.rentSeparator}>to</Text>

        <TextInput
          value={maxRent}
          onChangeText={setMaxRent}
          placeholder="Max ₹"
          placeholderTextColor="#94A3B8"
          keyboardType="numeric"
          style={styles.rentInput}
        />
      </View>

      {/* Listings */}
      <View style={styles.resultsHeader}>
        <Text style={styles.sectionTitle}>Available Rooms</Text>

        <Text style={styles.resultCount}>
          {filteredListings.length} found
        </Text>
      </View>

      {isLoading ? (
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#6366F1" />

          <Text style={styles.loadingText}>
            Finding rooms...
          </Text>
        </View>
      ) : errorMessage ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>⚠️</Text>
          <Text style={styles.emptyTitle}>Could not load rooms</Text>
          <Text style={styles.emptyText}>{errorMessage}</Text>
          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setIsLoading(true);
              void loadDiscoverData();
            }}
          >
            <Text style={styles.clearButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : filteredListings.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Text style={styles.emptyEmoji}>🏡</Text>

          <Text style={styles.emptyTitle}>
            No rooms found
          </Text>

          <Text style={styles.emptyText}>
            Try another city, area, or rent range.
          </Text>

          <TouchableOpacity
            style={styles.clearButton}
            onPress={() => {
              setSearch('');
              setSelectedRoomType('all');
              setSortBy('newest');
              setMinRent('');
              setMaxRent('');
            }}
          >
            <Text style={styles.clearButtonText}>
              Clear Filters
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        filteredListings.map(renderListing)
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  content: {
    padding: Spacing.lg,
    paddingBottom: 40,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  heading: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSizes.base,
    marginTop: 6,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 14,
    paddingHorizontal: 14,
    marginBottom: Spacing.lg,
  },
  searchIcon: {
    fontSize: 18,
    marginRight: 10,
  },
  searchInput: {
    flex: 1,
    color: '#F8FAFC',
    paddingVertical: 14,
    fontSize: 15,
  },
  sectionTitle: {
    color: Colors.textPrimary,
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 10,
  },
  propertyOptions: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginBottom: Spacing.lg,
  },
  propertyButton: {
    paddingHorizontal: 14,
    paddingVertical: 10,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 20,
  },
  selectedPropertyButton: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },
  propertyButtonText: {
    color: '#CBD5E1',
    fontSize: 13,
    fontWeight: '500',
  },
  selectedPropertyButtonText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },
  rentInputs: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: Spacing.lg,
  },
  rentInput: {
    flex: 1,
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: '#F8FAFC',
    fontSize: 14,
  },
  rentSeparator: {
    color: Colors.textSecondary,
  },
  resultsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 10,
  },
  resultCount: {
    color: Colors.textSecondary,
    fontSize: 13,
  },
  listingCard: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 16,
    overflow: 'hidden',
    marginBottom: 16,
  },
  imageWrapper: {
    position: 'relative',
  },
  favoriteButton: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(15, 23, 42, 0.75)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  favoriteIcon: {
    fontSize: 18,
  },
  listingImage: {
    width: '100%',
    height: 190,
    backgroundColor: '#334155',
  },
  imagePlaceholder: {
    height: 190,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  placeholderEmoji: {
    fontSize: 42,
  },
  placeholderText: {
    color: '#CBD5E1',
    marginTop: 8,
  },
  listingInfo: {
    padding: 14,
  },
  listingTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
  },
  location: {
    color: '#94A3B8',
    fontSize: 13,
    marginTop: 6,
  },
  rent: {
    color: '#A5B4FC',
    fontSize: 20,
    fontWeight: 'bold',
    marginTop: 10,
  },
  perMonth: {
    color: '#94A3B8',
    fontSize: 13,
    fontWeight: 'normal',
  },
  detailsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 10,
  },
  detailTag: {
    color: '#CBD5E1',
    backgroundColor: '#334155',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    fontSize: 12,
  },
  compatibilityRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 14,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#334155',
  },
  compatibilityLabel: {
    color: '#A5B4FC',
    fontSize: 13,
    fontWeight: '600',
  },
  compatibilityScore: {
    color: '#4ADE80',
    fontSize: 14,
    fontWeight: 'bold',
  },
  preferencesNeeded: {
    color: '#FBBF24',
    fontSize: 12,
  },
  matchDetails: {
    color: '#94A3B8',
    fontSize: 11,
    marginTop: 6,
  },
  viewDetails: {
    color: '#A5B4FC',
    fontSize: 14,
    fontWeight: '600',
    marginTop: 14,
  },
  loadingContainer: {
    alignItems: 'center',
    paddingVertical: 40,
  },
  loadingText: {
    color: Colors.textSecondary,
    marginTop: 12,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    backgroundColor: '#1E293B',
    borderRadius: 16,
    paddingHorizontal: 20,
  },
  emptyEmoji: {
    fontSize: 42,
  },
  emptyTitle: {
    color: '#F8FAFC',
    fontSize: 18,
    fontWeight: 'bold',
    marginTop: 12,
  },
  emptyText: {
    color: '#94A3B8',
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  clearButton: {
    backgroundColor: '#6366F1',
    borderRadius: 10,
    paddingHorizontal: 18,
    paddingVertical: 10,
    marginTop: 16,
  },
  clearButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },
});
