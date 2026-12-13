import { Redirect } from 'expo-router';
import { useAuth } from '@/contexts/AuthContext';
import { ActivityIndicator, View } from 'react-native';
import { Colors } from '@/constants/theme';

/**
 * Root index — redirects based on auth state.
 * Unauthenticated  → welcome / auth flow
 * Authenticated    → main tabs
 */
export default function Index() {
  const { session, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: Colors.background }}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  return session ? (
    <Redirect href="/(tabs)/discover" />
  ) : (
    <Redirect href="/(auth)/welcome" />
  );
}
