import React, { useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import { File } from 'expo-file-system';
import { useRouter } from 'expo-router';

import {
  Colors,
  FontSizes,
  FontWeights,
  Spacing,
} from '@/constants/theme';

import { supabase } from '@/lib/supabase';
import { useAuth } from '@/contexts/AuthContext';

const ROOM_TYPE_OPTIONS = [
  { label: 'Private Room', value: 'private' },
  { label: 'Shared Room', value: 'shared' },
];

const FURNISHING_OPTIONS = [
  { label: 'Furnished', value: 'furnished' },
  { label: 'Semi-furnished', value: 'semi_furnished' },
  { label: 'Unfurnished', value: 'unfurnished' },
];

const MAX_PHOTOS = 5;
const STORAGE_BUCKET = 'listing-images';

export default function AddRoomScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [city, setCity] = useState('');
  const [area, setArea] = useState('');
  const [rent, setRent] = useState('');
  const [deposit, setDeposit] = useState('');
  const [roomType, setRoomType] = useState('');
  const [furnishing, setFurnishing] = useState('');

  const [selectedPhotos, setSelectedPhotos] = useState<
    ImagePicker.ImagePickerAsset[]
  >([]);

  const [isPublishing, setIsPublishing] = useState(false);

  // Select photos from the device gallery
  const handleChoosePhotos = async () => {
    try {
      const remainingSlots = MAX_PHOTOS - selectedPhotos.length;

      if (remainingSlots <= 0) {
        Alert.alert(
          'Photo limit reached',
          `You can select a maximum of ${MAX_PHOTOS} photos.`
        );
        return;
      }

      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permission required',
          'Please allow gallery access to select room photos.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsMultipleSelection: true,
        selectionLimit: remainingSlots,
        quality: 0.8,
      });

      if (result.canceled) {
        return;
      }

      const newPhotos = result.assets || [];

      setSelectedPhotos((previousPhotos) => {
        const combinedPhotos = [...previousPhotos, ...newPhotos];

        return combinedPhotos.slice(0, MAX_PHOTOS);
      });
    } catch (error: any) {
      console.error('Photo selection error:', error);

      Alert.alert(
        'Could not select photos',
        error?.message ||
          'Something went wrong while selecting photos.'
      );
    }
  };

  // Remove a selected photo before publishing
  const handleRemovePhoto = (indexToRemove: number) => {
    setSelectedPhotos((previousPhotos) =>
      previousPhotos.filter(
        (_, index) => index !== indexToRemove
      )
    );
  };

  // Upload selected photos to Supabase Storage
  const uploadPhotos = async (): Promise<string[]> => {
    if (!user) {
      throw new Error('Please log in before uploading photos.');
    }

    const uploadedImageUrls: string[] = [];

    for (
      let index = 0;
      index < selectedPhotos.length;
      index++
    ) {
      const photo = selectedPhotos[index];

      const fileExtension =
        photo.mimeType?.split('/')[1]?.replace('jpeg', 'jpg') ||
        photo.uri.split('.').pop()?.split('?')[0] ||
        'jpg';

      const filePath = `${user.id}/${Date.now()}-${index}.${fileExtension}`;

      try {
        // Read the local image as ArrayBuffer (File API on native, fetch on web)
        let arrayBuffer: ArrayBuffer;
        if (Platform.OS === 'web') {
          const response = await fetch(photo.uri);
          arrayBuffer = await response.arrayBuffer();
        } else {
          const file = new File(photo.uri);
          arrayBuffer = await file.arrayBuffer();
        }

        console.log('Selected photo URI:', photo.uri);
        console.log('Photo size in bytes:', arrayBuffer.byteLength);

        // Stop if the selected file is empty
        if (arrayBuffer.byteLength === 0) {
          throw new Error(
            'The selected photo is empty. Please choose another photo.'
          );
        }

        const contentType = photo.mimeType || 'image/jpeg';

        // Upload actual image data to Supabase Storage
        const { error: uploadError } = await supabase.storage
          .from(STORAGE_BUCKET)
          .upload(filePath, arrayBuffer, {
            contentType,
            upsert: false,
          });

        if (uploadError) {
          throw uploadError;
        }

        // Get the public URL of the uploaded image
        const { data } = supabase.storage
          .from(STORAGE_BUCKET)
          .getPublicUrl(filePath);

        uploadedImageUrls.push(data.publicUrl);

        console.log('Uploaded image URL:', data.publicUrl);
      } catch (error: any) {
        console.error('Photo upload failed:', error);

        throw new Error(
          error?.message || 'Failed to upload room photo.'
        );
      }
    }

    return uploadedImageUrls;
  };

  // Validate and publish the room
  const handlePublish = async () => {
    if (
      !title.trim() ||
      !city.trim() ||
      !area.trim() ||
      !rent.trim() ||
      !roomType ||
      !furnishing
    ) {
      Alert.alert(
        'Missing details',
        'Please fill in all required fields.'
      );
      return;
    }

    const rentAmount = Number(rent);

    const depositAmount = deposit.trim()
      ? Number(deposit)
      : null;

    if (!Number.isFinite(rentAmount) || rentAmount <= 0) {
      Alert.alert(
        'Invalid rent',
        'Please enter a valid monthly rent.'
      );
      return;
    }

    if (
      depositAmount !== null &&
      (!Number.isFinite(depositAmount) ||
        depositAmount < 0)
    ) {
      Alert.alert(
        'Invalid deposit',
        'Please enter a valid deposit amount.'
      );
      return;
    }

    if (!user) {
      Alert.alert(
        'Login required',
        'Please log in before publishing a room.'
      );
      return;
    }

    try {
      setIsPublishing(true);

      // Upload photos first and collect their public URLs
      const imageUrls = await uploadPhotos();

      // Save the listing with its image URLs
      const { error } = await supabase
        .from('listings')
        .insert({
          owner_id: user.id,
          title: title.trim(),
          description: description.trim() || null,
          city: city.trim(),
          area: area.trim(),
          rent: rentAmount,
          deposit: depositAmount,
          room_type: roomType,
          furnishing,
          available_from: new Date()
            .toISOString()
            .split('T')[0],
          images: imageUrls,
          amenities: [],
          is_active: true,
        });

      if (error) {
        throw error;
      }

      Alert.alert(
        'Room published!',
        'Your room and photos have been saved successfully.',
        [
          {
            text: 'OK',
            onPress: () => router.back(),
          },
        ]
      );
    } catch (error: any) {
      console.error('Room publishing error:', error);

      Alert.alert(
        'Could not publish room',
        error?.message ||
          'Something went wrong while saving your room.'
      );
    } finally {
      setIsPublishing(false);
    }
  };

  // Reusable text input
  const renderInput = (
    label: string,
    value: string,
    onChangeText: (text: string) => void,
    placeholder: string,
    options: {
      multiline?: boolean;
      keyboardType?: 'default' | 'numeric';
    } = {}
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>

      <TextInput
        value={value}
        onChangeText={onChangeText}
        placeholder={placeholder}
        placeholderTextColor="#94A3B8"
        style={[
          styles.input,
          options.multiline && styles.multilineInput,
        ]}
        multiline={options.multiline}
        keyboardType={options.keyboardType ?? 'default'}
      />
    </View>
  );

  // Reusable option buttons
  const renderOptions = (
    label: string,
    options: { label: string; value: string }[],
    selectedValue: string,
    onSelect: (value: string) => void
  ) => (
    <View style={styles.field}>
      <Text style={styles.label}>{label} *</Text>

      <View style={styles.optionsContainer}>
        {options.map((option) => {
          const selected =
            selectedValue === option.value;

          return (
            <TouchableOpacity
              key={option.value}
              style={[
                styles.optionButton,
                selected && styles.selectedOption,
              ]}
              onPress={() => onSelect(option.value)}
            >
              <Text
                style={[
                  styles.optionText,
                  selected && styles.selectedOptionText,
                ]}
              >
                {option.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <TouchableOpacity onPress={() => router.back()}>
        <Text style={styles.back}>‹ Back to Rooms</Text>
      </TouchableOpacity>

      <Text style={styles.heading}>
        🏠 Add Your Room
      </Text>

      <Text style={styles.subtitle}>
        Share your room with people looking for a place to stay.
      </Text>

      {/* Room Photos */}
      <View style={styles.field}>
        <Text style={styles.label}>
          Room Photos ({selectedPhotos.length}/{MAX_PHOTOS})
        </Text>

        <TouchableOpacity
          style={styles.photoButton}
          onPress={handleChoosePhotos}
          disabled={isPublishing}
        >
          <Text style={styles.photoButtonText}>
            📷 Choose Photos
          </Text>
        </TouchableOpacity>

        <Text style={styles.photoHint}>
          Add up to 5 photos of your room.
        </Text>

        {selectedPhotos.length > 0 && (
          <View style={styles.photosContainer}>
            {selectedPhotos.map((photo, index) => (
              <View
                key={`${photo.uri}-${index}`}
                style={styles.photoItem}
              >
                <Image
                  source={{ uri: photo.uri }}
                  style={styles.photoPreview}
                />

                <TouchableOpacity
                  style={styles.removePhotoButton}
                  onPress={() => handleRemovePhoto(index)}
                  disabled={isPublishing}
                >
                  <Text style={styles.removePhotoText}>
                    ×
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </View>
        )}
      </View>

      {renderInput(
        'Room Title',
        title,
        setTitle,
        'Example: Spacious room near college'
      )}

      {renderInput(
        'Description',
        description,
        setDescription,
        'Describe the room and living conditions',
        { multiline: true }
      )}

      {renderInput(
        'City',
        city,
        setCity,
        'Enter city'
      )}

      {renderInput(
        'Area',
        area,
        setArea,
        'Enter area or locality'
      )}

      {renderInput(
        'Monthly Rent (₹)',
        rent,
        setRent,
        'Enter monthly rent',
        { keyboardType: 'numeric' }
      )}

      {renderInput(
        'Deposit (₹)',
        deposit,
        setDeposit,
        'Enter deposit amount',
        { keyboardType: 'numeric' }
      )}

      {renderOptions(
        'Room Type',
        ROOM_TYPE_OPTIONS,
        roomType,
        setRoomType
      )}

      {renderOptions(
        'Furnishing',
        FURNISHING_OPTIONS,
        furnishing,
        setFurnishing
      )}

      <TouchableOpacity
        style={[
          styles.publishButton,
          isPublishing && styles.disabledButton,
        ]}
        onPress={handlePublish}
        disabled={isPublishing}
      >
        {isPublishing ? (
          <View style={styles.loadingContainer}>
            <ActivityIndicator color="#FFFFFF" />

            <Text style={styles.publishText}>
              Uploading & Publishing...
            </Text>
          </View>
        ) : (
          <Text style={styles.publishText}>
            Publish Room
          </Text>
        )}
      </TouchableOpacity>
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

  back: {
    color: '#A5B4FC',
    fontSize: 16,
    marginBottom: Spacing.lg,
  },

  heading: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
  },

  subtitle: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    marginTop: Spacing.sm,
    marginBottom: Spacing.lg,
  },

  field: {
    marginBottom: Spacing.md,
  },

  label: {
    color: Colors.textPrimary,
    fontSize: 14,
    fontWeight: '600',
    marginBottom: 8,
  },

  input: {
    backgroundColor: '#1E293B',
    color: '#F8FAFC',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 14,
    fontSize: 15,
  },

  multilineInput: {
    minHeight: 100,
    textAlignVertical: 'top',
  },

  optionsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },

  optionButton: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#334155',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },

  selectedOption: {
    backgroundColor: '#6366F1',
    borderColor: '#6366F1',
  },

  optionText: {
    color: '#CBD5E1',
    fontSize: 14,
  },

  selectedOptionText: {
    color: '#FFFFFF',
    fontWeight: 'bold',
  },

  photoButton: {
    backgroundColor: '#1E293B',
    borderWidth: 1,
    borderColor: '#6366F1',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
  },

  photoButtonText: {
    color: '#A5B4FC',
    fontSize: 15,
    fontWeight: '600',
  },

  photoHint: {
    color: '#94A3B8',
    fontSize: 12,
    marginTop: 8,
  },

  photosContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 12,
  },

  photoItem: {
    width: 100,
    height: 100,
    position: 'relative',
  },

  photoPreview: {
    width: '100%',
    height: '100%',
    borderRadius: 12,
    backgroundColor: '#1E293B',
  },

  removePhotoButton: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 25,
    height: 25,
    borderRadius: 13,
    backgroundColor: '#EF4444',
    alignItems: 'center',
    justifyContent: 'center',
  },

  removePhotoText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 23,
    fontWeight: 'bold',
  },

  publishButton: {
    backgroundColor: '#6366F1',
    paddingVertical: 16,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: Spacing.md,
  },

  disabledButton: {
    opacity: 0.6,
  },

  loadingContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },

  publishText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: 'bold',
  },
});