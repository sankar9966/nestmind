import React, { useState } from 'react';
import { Image, ImageResizeMode, ImageStyle, StyleProp, Text, View, ViewStyle } from 'react-native';

export function getValidImageUrls(images: string[] | string | null | undefined): string[] {
  const isValidHttpUrl = (value: unknown): value is string =>
    typeof value === 'string' && /^https?:\/\//i.test(value.trim());

  if (Array.isArray(images)) {
    return images.filter(isValidHttpUrl).map((url) => url.trim());
  }

  if (typeof images === 'string') {
    const trimmed = images.trim();
    if (!trimmed) return [];
    try {
      const parsed = JSON.parse(trimmed);
      if (Array.isArray(parsed)) {
        return parsed.filter(isValidHttpUrl).map((url) => url.trim());
      }
      if (isValidHttpUrl(parsed)) {
        return [parsed.trim()];
      }
    } catch {
      if (isValidHttpUrl(trimmed)) {
        return [trimmed];
      }
    }
  }

  return [];
}

interface SafeListingImageProps {
  uri?: string | null;
  imageStyle: StyleProp<ImageStyle>;
  placeholderStyle: StyleProp<ViewStyle>;
  resizeMode?: ImageResizeMode;
  placeholderEmoji?: string;
  placeholderText?: string;
  emojiStyle?: StyleProp<any>;
  textStyle?: StyleProp<any>;
}

export function SafeListingImage({
  uri,
  imageStyle,
  placeholderStyle,
  resizeMode = 'cover',
  placeholderEmoji = '🏠',
  placeholderText = 'No photo available',
  emojiStyle,
  textStyle,
}: SafeListingImageProps) {
  const [failed, setFailed] = useState(false);

  if (!uri || failed) {
    return React.createElement(
      View,
      { style: placeholderStyle },
      React.createElement(Text, { style: emojiStyle }, placeholderEmoji),
      React.createElement(Text, { style: textStyle }, placeholderText)
    );
  }

  return React.createElement(Image, {
    source: { uri },
    style: imageStyle,
    resizeMode,
    onError: () => setFailed(true),
  });
}
