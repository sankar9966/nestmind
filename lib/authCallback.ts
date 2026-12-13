import type { EmailOtpType } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';

const EMAIL_OTP_TYPES: ReadonlySet<string> = new Set([
  'signup',
  'invite',
  'magiclink',
  'recovery',
  'email_change',
  'email',
]);

// Shared in-memory deduplication so single-use PKCE codes are never exchanged twice
// if both AuthContext's global Linking listener and /auth/callback receive the same URL.
const handledAuthKeys = new Set<string>();

export type ParsedCallback = {
  code?: string;
  tokenHash?: string;
  type?: string;
  accessToken?: string;
  refreshToken?: string;
  error?: string;
  errorCode?: string;
  errorDescription?: string;
};

export function getSingleParam(value: string | string[] | undefined): string | undefined {
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value.length > 0) return value[0];
  return undefined;
}

export function parseAuthUrlParams(rawUrl: string | null | undefined): Record<string, string> {
  const result: Record<string, string> = {};
  if (!rawUrl) return result;

  try {
    const queryIndex = rawUrl.indexOf('?');
    const hashIndex = rawUrl.indexOf('#');

    if (queryIndex !== -1) {
      const queryEnd = hashIndex !== -1 && hashIndex > queryIndex ? hashIndex : rawUrl.length;
      const queryPart = rawUrl.slice(queryIndex + 1, queryEnd);
      new URLSearchParams(queryPart).forEach((v, k) => {
        if (v) result[k] = v;
      });
    }

    if (hashIndex !== -1) {
      const hashPart = rawUrl.slice(hashIndex + 1);
      new URLSearchParams(hashPart).forEach((v, k) => {
        if (v) result[k] = v;
      });
    }
  } catch {
    // Ignore malformed URL segments
  }

  return result;
}

export function mergeAuthCallbackParams(
  rawUrl: string | null | undefined,
  routeParams: Record<string, string | string[] | undefined> = {}
): ParsedCallback {
  const urlParams = parseAuthUrlParams(rawUrl);
  const pick = (key: string) => urlParams[key] ?? getSingleParam(routeParams[key]);

  return {
    code: pick('code'),
    tokenHash: pick('token_hash'),
    type: pick('type'),
    accessToken: pick('access_token'),
    refreshToken: pick('refresh_token'),
    error: pick('error'),
    errorCode: pick('error_code'),
    errorDescription: pick('error_description'),
  };
}

export type AuthCallbackOutcome =
  | { status: 'success'; flow: 'recovery' | 'default' }
  | { status: 'error'; message: string; isExpired?: boolean }
  | { status: 'ignored' }
  | { status: 'no_params' };

export async function processAuthCallback(parsed: ParsedCallback): Promise<AuthCallbackOutcome> {
  const dedupeKey = parsed.code
    ? `code:${parsed.code}`
    : parsed.tokenHash
      ? `token:${parsed.tokenHash}`
      : parsed.accessToken
        ? `access:${parsed.accessToken}`
        : parsed.errorDescription || parsed.error
          ? `err:${parsed.errorDescription || parsed.error}`
          : null;

  if (!dedupeKey) {
    return { status: 'no_params' };
  }

  if (handledAuthKeys.has(dedupeKey)) {
    return { status: 'ignored' };
  }
  handledAuthKeys.add(dedupeKey);

  if (parsed.errorDescription || parsed.error) {
    const readableError = (parsed.errorDescription || parsed.error || 'Verification failed.')
      .replace(/\+/g, ' ');
    const isExpired =
      parsed.errorCode === 'otp_expired' || /expired/i.test(readableError);
    return { status: 'error', message: `Verification failed: ${readableError}`, isExpired };
  }

  const flow: 'recovery' | 'default' = parsed.type === 'recovery' ? 'recovery' : 'default';

  if (parsed.code) {
    const { error } = await supabase.auth.exchangeCodeForSession(parsed.code);
    if (error) {
      const { data: existing } = await supabase.auth.getSession();
      if (existing.session) {
        return { status: 'success', flow };
      }
      return { status: 'error', message: `Verification failed: ${error.message}` };
    }
    return { status: 'success', flow };
  }

  if (parsed.tokenHash && parsed.type && EMAIL_OTP_TYPES.has(parsed.type)) {
    const { error } = await supabase.auth.verifyOtp({
      token_hash: parsed.tokenHash,
      type: parsed.type as EmailOtpType,
    });
    if (error) {
      const isExpired = /expired/i.test(error.message);
      return { status: 'error', message: `Verification failed: ${error.message}`, isExpired };
    }
    return { status: 'success', flow };
  }

  if (parsed.accessToken && parsed.refreshToken) {
    const { error } = await supabase.auth.setSession({
      access_token: parsed.accessToken,
      refresh_token: parsed.refreshToken,
    });
    if (error) {
      return { status: 'error', message: `Verification failed: ${error.message}` };
    }
    return { status: 'success', flow };
  }

  return { status: 'no_params' };
}
