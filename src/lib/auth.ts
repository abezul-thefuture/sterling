import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { supabase } from './supabase';

WebBrowser.maybeCompleteAuthSession();

type SignUpPayload = {
  email: string;
  password: string;
  fullName: string;
  username: string;
  role: string;
  operatingMarkets: string[];
  marketOther?: string;
  mainGoals: string[];
};

type CoreSignUpPayload = {
  email: string;
  password: string;
};

export async function signInWithEmail(email: string, password: string) {
  const { data, error } = await supabase.auth.signInWithPassword({
    email: email.trim().toLowerCase(),
    password,
  });
  if (error) throw error;
  return data;
}

export async function signInWithIdentifier(identifier: string, password: string) {
  const normalized = identifier.trim().toLowerCase();
  if (!normalized) throw new Error('Email or username is required');

  if (normalized.includes('@')) {
    return signInWithEmail(normalized, password);
  }

  const { data: profile, error: lookupError } = await supabase
    .from('profiles')
    .select('email')
    .eq('username', normalized)
    .maybeSingle();

  if (lookupError) {
    throw new Error('Unable to sign in with username. Please use your email.');
  }
  if (!profile?.email) {
    throw new Error('Username not found');
  }

  return signInWithEmail(profile.email, password);
}

export async function signUpWithOnboarding(payload: SignUpPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
    options: {
      data: {
        full_name: payload.fullName.trim(),
        username: payload.username.trim().toLowerCase(),
        role: payload.role,
        operating_markets: payload.operatingMarkets,
        market_other: payload.marketOther?.trim() || null,
        main_goals: payload.mainGoals,
      },
    },
  });
  if (error) throw error;
  return data;
}

export async function signUpCoreAccount(payload: CoreSignUpPayload) {
  const { data, error } = await supabase.auth.signUp({
    email: payload.email.trim().toLowerCase(),
    password: payload.password,
  });
  if (error) throw error;
  return data;
}

export async function verifySignUpEmailCode(email: string, code: string) {
  const { data, error } = await supabase.auth.verifyOtp({
    email: email.trim().toLowerCase(),
    token: code.trim(),
    type: 'signup',
  });
  if (error) throw error;
  return data;
}

export async function resendSignUpVerificationCode(email: string) {
  const { data, error } = await supabase.auth.resend({
    type: 'signup',
    email: email.trim().toLowerCase(),
  });
  if (error) throw error;
  return data;
}

export async function saveOnboardingDetails(details: {
  role: string;
  operatingMarkets: string[];
  marketOther?: string;
  mainGoals: string[];
}) {
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return;

  const { error } = await supabase
    .from('profiles')
    .update({
      role: details.role,
      operating_markets: details.operatingMarkets,
      market_other: details.marketOther || null,
      main_goals: details.mainGoals,
    })
    .eq('id', user.id);

  if (error) throw error;
}

export async function isUsernameAvailable(username: string) {
  const normalized = username.trim().toLowerCase();
  if (!normalized) return false;

  // Prefer server-side RPC (can be SECURITY DEFINER) so RLS never masks existing usernames.
  const rpcResult = await supabase.rpc('is_username_available', {
    candidate_username: normalized,
  });
  if (!rpcResult.error && typeof rpcResult.data === 'boolean') {
    return rpcResult.data;
  }

  // Fallback: case-insensitive query for projects that have not created the RPC yet.
  const { count, error } = await supabase
    .from('profiles')
    .select('id', { count: 'exact', head: true })
    .ilike('username', normalized);
  if (error) throw error;
  return (count ?? 0) === 0;
}

export async function setUsernameForCurrentUser(username: string, fullName?: string) {
  const normalized = username.trim().toLowerCase();
  if (!normalized) throw new Error('Username is required');

  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) throw new Error('Please verify your email code before setting username.');

  const updates: Record<string, string> = { username: normalized };
  if (fullName?.trim()) {
    updates.full_name = fullName.trim();
  }

  const { error } = await supabase.from('profiles').update(updates).eq('id', user.id);
  if (error?.message?.toLowerCase().includes('duplicate key') || error?.message?.toLowerCase().includes('unique')) {
    throw new Error('Username is already taken. Try another one.');
  }
  if (error) throw error;
}

export async function signInWithGoogle() {
  const redirectTo = Linking.createURL('auth/callback');
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo, skipBrowserRedirect: true },
  });
  if (error) throw error;
  if (!data?.url) throw new Error('Google auth URL was not created');

  const result = await WebBrowser.openAuthSessionAsync(data.url, redirectTo);
  if (result.type !== 'success' || !result.url) return null;

  const normalized = result.url.includes('#')
    ? result.url.replace('#', '?')
    : result.url;
  const callbackUrl = new URL(normalized);
  const accessToken = callbackUrl.searchParams.get('access_token');
  const refreshToken = callbackUrl.searchParams.get('refresh_token');

  if (!accessToken || !refreshToken) return null;

  const sessionResult = await supabase.auth.setSession({
    access_token: accessToken,
    refresh_token: refreshToken,
  });
  if (sessionResult.error) throw sessionResult.error;
  return sessionResult.data;
}
