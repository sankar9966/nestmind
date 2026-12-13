import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from 'react-native';
import * as Linking from 'expo-linking';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { supabase } from '@/lib/supabase';
import {
  getSingleParam,
  mergeAuthCallbackParams,
  processAuthCallback,
} from '@/lib/authCallback';
import { Colors, FontSizes, FontWeights, Radii, Spacing } from '@/constants/theme';

export default function AuthCallbackScreen() {
  const routeParams = useLocalSearchParams<{
    code?: string;
    token_hash?: string;
    type?: string;
    access_token?: string;
    refresh_token?: string;
    error?: string;
    error_code?: string;
    error_description?: string;
  }>();
  const linkingUrl = Linking.useLinkingURL();
  const router = useRouter();

  const [status, setStatus] = useState<'verifying' | 'success' | 'expired' | 'error'>('verifying');
  const [message, setMessage] = useState('Verifying your email...');
  const [warmUrl, setWarmUrl] = useState<string | null>(null);

  const codeParam = getSingleParam(routeParams.code);
  const tokenHashParam = getSingleParam(routeParams.token_hash);
  const typeParam = getSingleParam(routeParams.type);
  const accessTokenParam = getSingleParam(routeParams.access_token);
  const refreshTokenParam = getSingleParam(routeParams.refresh_token);
  const errorParam = getSingleParam(routeParams.error);
  const errorCodeParam = getSingleParam(routeParams.error_code);
  const errorDescriptionParam = getSingleParam(routeParams.error_description);

  useEffect(() => {
    const subscription = Linking.addEventListener('url', ({ url }) => {
      setWarmUrl(url);
    });
    return () => {
      subscription.remove();
    };
  }, []);

  useEffect(() => {
    let active = true;

    const completeVerification = async () => {
      const webUrl =
        Platform.OS === 'web' && typeof window !== 'undefined'
          ? window.location.href
          : null;
      const rawUrl = warmUrl ?? linkingUrl ?? webUrl ?? (await Linking.getInitialURL());
      if (!active) return;

      const parsed = mergeAuthCallbackParams(rawUrl, {
        code: codeParam,
        token_hash: tokenHashParam,
        type: typeParam,
        access_token: accessTokenParam,
        refresh_token: refreshTokenParam,
        error: errorParam,
        error_code: errorCodeParam,
        error_description: errorDescriptionParam,
      });

      const outcome = await processAuthCallback(parsed);
      if (!active) return;

      if (outcome.status === 'success') {
        setStatus('success');
        if (outcome.flow === 'recovery') {
          setMessage('Recovery link verified! Redirecting to reset password...');
          router.replace('/(auth)/reset-password');
        } else {
          setMessage(
            Platform.OS === 'web'
              ? 'Your email is verified! Open the NestMind app and log in with your email and password.'
              : 'Email verified successfully!'
          );
          if (Platform.OS !== 'web') {
            router.replace('/');
          }
        }
        return;
      }

      if (outcome.status === 'error') {
        setStatus(outcome.isExpired ? 'expired' : 'error');
        setMessage(
          outcome.isExpired
            ? 'This verification link has expired. Please open NestMind and request a new verification email.'
            : outcome.message
        );
        return;
      }

      const { data: existing } = await supabase.auth.getSession();
      if (!active) return;

      if (existing.session) {
        setStatus('success');
        setMessage(
          Platform.OS === 'web'
            ? 'Your email is verified! Open the NestMind app and log in with your email and password.'
            : 'Email verified successfully!'
        );
        if (Platform.OS !== 'web') {
          router.replace('/');
        }
        return;
      }

      if (outcome.status === 'no_params') {
        setStatus('error');
        setMessage('Verification link is missing or invalid.');
      }
    };

    void completeVerification();

    return () => {
      active = false;
    };
  }, [
    warmUrl,
    linkingUrl,
    codeParam,
    tokenHashParam,
    typeParam,
    accessTokenParam,
    refreshTokenParam,
    errorParam,
    errorCodeParam,
    errorDescriptionParam,
    router,
  ]);

  const handleOpenApp = () => {
    void Linking.openURL('nestmind://').catch(() => {
      // Ignore if custom scheme is not registered on the current device/browser
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.card}>
        <View style={styles.brandRow}>
          <View style={styles.logoBadge}>
            <Text style={styles.logoEmoji}>🏠</Text>
          </View>
          <Text style={styles.brandTitle}>NestMind</Text>
        </View>

        {status === 'verifying' && (
          <>
            <ActivityIndicator size="large" color={Colors.primary} style={styles.loader} />
            <Text style={styles.heading}>Verifying your email</Text>
            <Text style={styles.message}>{message}</Text>
          </>
        )}

        {status === 'success' && (
          <>
            <Text style={styles.statusIcon}>✅</Text>
            <Text style={styles.heading}>Email Verified</Text>
            <Text style={styles.message}>{message}</Text>

            <TouchableOpacity style={styles.button} onPress={handleOpenApp}>
              <Text style={styles.buttonText}>Open NestMind App</Text>
            </TouchableOpacity>

            <Text style={styles.helperText}>
              Using Expo Go during development? Return to Expo Go and log in with your verified email.
            </Text>
          </>
        )}

        {status === 'expired' && (
          <>
            <Text style={styles.statusIcon}>⏳</Text>
            <Text style={styles.heading}>Link Expired</Text>
            <Text style={[styles.message, styles.errorMessage]}>{message}</Text>
            <TouchableOpacity
              style={styles.button}
              onPress={Platform.OS === 'web' ? handleOpenApp : () => router.replace('/(auth)/login')}
            >
              <Text style={styles.buttonText}>
                {Platform.OS === 'web' ? 'Open NestMind App' : 'Back to Login'}
              </Text>
            </TouchableOpacity>
          </>
        )}

        {status === 'error' && (
          <>
            <Text style={styles.statusIcon}>⚠️</Text>
            <Text style={styles.heading}>Verification Failed</Text>
            <Text style={[styles.message, styles.errorMessage]}>{message}</Text>
            <TouchableOpacity
              style={styles.button}
              onPress={Platform.OS === 'web' ? handleOpenApp : () => router.replace('/(auth)/login')}
            >
              <Text style={styles.buttonText}>
                {Platform.OS === 'web' ? 'Open NestMind App' : 'Back to Login'}
              </Text>
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    alignItems: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 420,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radii.lg,
    padding: Spacing.xl,
    alignItems: 'center',
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    marginBottom: Spacing.lg,
  },
  logoBadge: {
    width: 36,
    height: 36,
    borderRadius: Radii.md,
    backgroundColor: Colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoEmoji: {
    fontSize: 18,
  },
  brandTitle: {
    fontSize: FontSizes.lg,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
  },
  loader: {
    marginBottom: Spacing.md,
  },
  statusIcon: {
    fontSize: 40,
    marginBottom: Spacing.sm,
  },
  heading: {
    fontSize: FontSizes.xl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  message: {
    textAlign: 'center',
    color: Colors.textSecondary,
    fontSize: FontSizes.base,
    lineHeight: 22,
  },
  errorMessage: {
    color: Colors.error,
  },
  button: {
    marginTop: Spacing.lg,
    width: '100%',
    backgroundColor: Colors.primary,
    paddingHorizontal: Spacing.lg,
    paddingVertical: Spacing.md,
    borderRadius: Radii.md,
    alignItems: 'center',
  },
  buttonText: {
    color: Colors.white,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
  },
  helperText: {
    marginTop: Spacing.md,
    textAlign: 'center',
    color: Colors.textMuted,
    fontSize: FontSizes.xs,
    lineHeight: 18,
  },
});
