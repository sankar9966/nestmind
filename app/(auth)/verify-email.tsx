
import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  StyleSheet,
  TouchableOpacity,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';
import { useAuth } from '@/contexts/AuthContext';
import { useLocalSearchParams, useRouter } from 'expo-router';

export default function VerifyEmailScreen() {
  const { resendVerification, pendingVerificationEmail, user } = useAuth();
  const { email: paramEmail } = useLocalSearchParams<{ email?: string }>();
  const router = useRouter();

  const knownEmail =
    (typeof paramEmail === 'string' ? paramEmail : undefined) ??
    pendingVerificationEmail ??
    user?.email ??
    '';

  const [manualEmail, setManualEmail] = useState('');
  const [resending, setResending] = useState(false);

  const targetEmail = (knownEmail || manualEmail).trim().toLowerCase();

  const handleResend = async () => {
    if (!targetEmail || !targetEmail.includes('@')) {
      Alert.alert('Email required', 'Please enter the email address you signed up with.');
      return;
    }

    try {
      setResending(true);
      await resendVerification(targetEmail);
      Alert.alert('Email sent', `Verification link sent to ${targetEmail}. Please check your inbox.`);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Could not resend email.');
    } finally {
      setResending(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Verify Your Email</Text>

      <Text style={styles.subtitle}>
        {knownEmail
          ? `We've sent a verification link to ${knownEmail}. Please open your inbox and tap the link to verify your account.`
          : "We've sent a verification link to your email address. Please open your inbox and tap the link to verify your account."}
      </Text>

      {!knownEmail && (
        <TextInput
          style={styles.input}
          placeholder="Enter your email address"
          placeholderTextColor={Colors.textSecondary}
          value={manualEmail}
          onChangeText={setManualEmail}
          keyboardType="email-address"
          autoCapitalize="none"
        />
      )}

      <TouchableOpacity
        style={[styles.button, resending && styles.buttonDisabled]}
        onPress={handleResend}
        disabled={resending}
      >
        {resending ? (
          <ActivityIndicator color="#FFFFFF" />
        ) : (
          <Text style={styles.buttonText}>Resend Verification Email</Text>
        )}
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.replace('/(auth)/login')}
      >
        <Text style={styles.loginText}>Back to Login</Text>
      </TouchableOpacity>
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
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.md,
  },
  subtitle: {
    fontSize: FontSizes.base,
    color: Colors.textSecondary,
    textAlign: 'center',
    marginBottom: Spacing.lg,
  },
  button: {
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: 12,
    width: '100%',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  buttonDisabled: {
    opacity: 0.7,
  },
  input: {
    backgroundColor: Colors.surface,
    color: Colors.textPrimary,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    width: '100%',
    marginBottom: Spacing.md,
  },
  buttonText: {
    color: '#FFFFFF',
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
  },
  loginText: {
    color: Colors.primary,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
  },
});
