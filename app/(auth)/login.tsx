import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, ActivityIndicator } from 'react-native';
import { useAuth } from '@/contexts/AuthContext';
import { router } from 'expo-router';
import { Colors, FontSizes, FontWeights, Spacing } from '@/constants/theme';

export default function LoginScreen() {
  const { signIn } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [secure, setSecure] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsVerification, setNeedsVerification] = useState(false);

  const validate = () => {
    if (!email.includes('@')) {
      setError('Please enter a valid email address');
      return false;
    }
    if (password.length < 6) {
      setError('Password must be at least 6 characters');
      return false;
    }
    setError(null);
    return true;
  };

  const handleLogin = async () => {
    if (!validate()) return;
    setLoading(true);
    setNeedsVerification(false);
    try {
      await signIn(email.trim().toLowerCase(), password);
      // Navigate to main app (tabs)
      router.replace('/(tabs)/discover');
    } catch (e: any) {
      const msg = e?.message || 'Login failed';
      const lower = msg.toLowerCase();
      if (lower.includes('email not confirmed')) {
        setError('Your email is not verified yet. Please check your inbox or resend the verification link.');
        setNeedsVerification(true);
      } else if (lower.includes('invalid login credentials')) {
        setError('Invalid email or password. If you just registered, please verify your email first.');
      } else {
        setError(msg);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Welcome Back</Text>
      {error && <Text style={styles.error}>{error}</Text>}
      {needsVerification && (
        <TouchableOpacity
          onPress={() =>
            router.push({
              pathname: '/(auth)/verify-email',
              params: { email: email.trim().toLowerCase() },
            })
          }
          style={styles.verifyHint}
        >
          <Text style={styles.link}>Resend verification email</Text>
        </TouchableOpacity>
      )}
      <TextInput
        style={styles.input}
        placeholder="Email"
        placeholderTextColor={Colors.textSecondary}
        autoCapitalize="none"
        keyboardType="email-address"
        value={email}
        onChangeText={setEmail}
      />
      <View style={styles.passwordContainer}>
        <TextInput
          style={styles.passwordInput}
          placeholder="Password"
          placeholderTextColor={Colors.textSecondary}
          secureTextEntry={secure}
          value={password}
          onChangeText={setPassword}
        />
        <TouchableOpacity onPress={() => setSecure(!secure)} style={styles.toggleBtn}>
          <Text style={styles.toggleText}>{secure ? 'Show' : 'Hide'}</Text>
        </TouchableOpacity>
      </View>
      <TouchableOpacity style={styles.button} onPress={handleLogin} disabled={loading}>
        {loading ? (
          <ActivityIndicator color={Colors.white} />
        ) : (
          <Text style={styles.buttonText}>Log In</Text>
        )}
      </TouchableOpacity>
      <View style={styles.footer}>
        <TouchableOpacity onPress={() => router.push('/(auth)/forgot-password')}>
          <Text style={styles.link}>Forgot password?</Text>
        </TouchableOpacity>
        <TouchableOpacity onPress={() => router.push('/(auth)/register')}>
          <Text style={styles.link}>{"Don't have an account? Sign Up"}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  title: {
    fontSize: FontSizes.xxl,
    fontWeight: FontWeights.bold,
    color: Colors.textPrimary,
    marginBottom: Spacing.lg,
    textAlign: 'center',
  },
  input: {
    backgroundColor: Colors.surface,
    color: Colors.textPrimary,
    padding: Spacing.md,
    borderRadius: 8,
    marginBottom: Spacing.md,
  },
  passwordContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.surface,
    borderRadius: 8,
    marginBottom: Spacing.md,
    paddingRight: Spacing.sm,
  },
  passwordInput: {
    flex: 1,
    padding: Spacing.md,
    color: Colors.textPrimary,
  },
  toggleBtn: {
    padding: Spacing.sm,
  },
  toggleText: {
    color: Colors.primaryLight,
    fontWeight: FontWeights.medium,
  },
  button: {
    backgroundColor: Colors.primary,
    padding: Spacing.md,
    borderRadius: 8,
    alignItems: 'center',
    marginTop: Spacing.md,
  },
  buttonText: {
    color: Colors.white,
    fontSize: FontSizes.base,
    fontWeight: FontWeights.bold,
  },
  footer: {
    marginTop: Spacing.lg,
    alignItems: 'center',
  },
  link: {
    color: Colors.primaryLight,
    marginTop: Spacing.sm,
  },
  error: {
    color: Colors.error,
    marginBottom: Spacing.sm,
    textAlign: 'center',
  },
  verifyHint: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
});
