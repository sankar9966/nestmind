import React, { createContext, useContext, useEffect, useState } from 'react';
import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import { Session, User } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { mergeAuthCallbackParams, processAuthCallback } from '@/lib/authCallback';

export function getAuthRedirectUrl(): string {
  const rawBaseUrl =
    Platform.OS === 'web' ? process.env.EXPO_PUBLIC_BASE_URL?.trim() : '';
  const trimmedBaseUrl = rawBaseUrl ? rawBaseUrl.replace(/^\/+|\/+$/g, '') : '';
  const prefix = trimmedBaseUrl ? `/${trimmedBaseUrl}` : '';
  return Linking.createURL(`${prefix}/auth/callback`);
}

interface AuthContextValue {
  session: Session | null;
  user: User | null;
  isLoading: boolean;
  pendingVerificationEmail: string | null;
  signIn: (email: string, password: string) => Promise<Session | null>;
  signUp: (email: string, password: string, fullName?: string) => Promise<Session | null>;
  signOut: () => Promise<void>;
  resetPassword: (email: string) => Promise<void>;
  resendVerification: (email?: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextValue>({
  session: null,
  user: null,
  isLoading: true,
  pendingVerificationEmail: null,
  signIn: async () => null,
  signUp: async () => null,
  signOut: async () => { },
  resetPassword: async () => { },
  resendVerification: async () => { },
});

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [pendingVerificationEmail, setPendingVerificationEmail] = useState<string | null>(null);


  useEffect(() => {
    let mounted = true;

    const initializeAuth = async () => {
      try {
        const { data: { session }, error } = await supabase.auth.getSession();

        if (error) {
          console.error('Session initialization error:', error.message);
        }

        if (mounted) {
          setSession(session);
        }
      } catch (error) {
        console.error('Auth initialization failed:', error);
      } finally {
        if (mounted) {
          setIsLoading(false);
        }
      }
    };

    initializeAuth();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      if (mounted) {
        setSession(session);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    const handleIncomingUrl = async (url: string | null) => {
      if (!url) return;
      const parsed = mergeAuthCallbackParams(url);
      await processAuthCallback(parsed);
    };

    void Linking.getInitialURL().then(handleIncomingUrl);
    const linkSubscription = Linking.addEventListener('url', ({ url }) => {
      void handleIncomingUrl(url);
    });

    return () => {
      linkSubscription.remove();
    };
  }, []);


  const signIn = async (email: string, password: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const { data, error } = await supabase.auth.signInWithPassword({
      email: normalizedEmail,
      password,
    });
    if (error) {
      if (error.message?.toLowerCase().includes('email not confirmed')) {
        setPendingVerificationEmail(normalizedEmail);
      }
      throw error;
    }
    setPendingVerificationEmail(null);
    setSession(data.session);
    return data.session;
  };

  const signUp = async (email: string, password: string, fullName?: string) => {
    const normalizedEmail = email.trim().toLowerCase();
    const trimmedName = fullName?.trim();
    const emailRedirectTo = getAuthRedirectUrl();
    if (__DEV__) {
      console.log('[Auth] signUp emailRedirectTo:', emailRedirectTo);
    }

    const { data, error } = await supabase.auth.signUp({
      email: normalizedEmail,
      password,
      options: {
        emailRedirectTo,
        ...(trimmedName ? { data: { full_name: trimmedName } } : {}),
      },
    });

    if (error) throw error;

    if (
      data.user &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      throw new Error('An account with this email already exists. Please log in instead.');
    }

    setPendingVerificationEmail(data.session ? null : normalizedEmail);
    setSession(data.session);
    return data.session;
  };

  const signOut = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) throw error;
    setPendingVerificationEmail(null);
    setSession(null);
  };

  const resetPassword = async (email: string) => {
    const { error } = await supabase.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo: getAuthRedirectUrl(),
      }
    );
    if (error) throw error;
  };

  const resendVerification = async (email?: string) => {
    const targetEmail = (
      email ??
      pendingVerificationEmail ??
      session?.user?.email
    )
      ?.trim()
      .toLowerCase();

    if (!targetEmail) {
      throw new Error('Email address is missing. Please sign up or enter your email again.');
    }

    const emailRedirectTo = getAuthRedirectUrl();
    if (__DEV__) {
      console.log('[Auth] resend emailRedirectTo:', emailRedirectTo);
    }

    const { error } = await supabase.auth.resend({
      type: 'signup',
      email: targetEmail,
      options: {
        emailRedirectTo,
      },
    });

    if (error) throw error;
    setPendingVerificationEmail(targetEmail);
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        user: session?.user ?? null,
        isLoading,
        pendingVerificationEmail,
        signIn,
        signUp,
        signOut,
        resetPassword,
        resendVerification,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
}
