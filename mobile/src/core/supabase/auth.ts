import type { Session, User } from '@supabase/supabase-js';
import { supabase } from './client';

export type UserProfile = {
  id: string;
  nickname: string;
  region: string;
  unit: 'km' | 'mi';
  weightKg: number | null;
  isPublic: boolean;
};

export type AuthSnapshot = {
  userId: string | null;
  email: string | null;
  isAnonymous: boolean;
  ready: boolean;
};

let pendingSignIn: Promise<Session> | null = null;

function requireClient() {
  if (!supabase) {
    throw new Error('Supabase가 설정되지 않았습니다. EXPO_PUBLIC_SUPABASE_URL/KEY를 확인하세요.');
  }
  return supabase;
}

/**
 * Ensures an authenticated session exists.
 * If no saved session is present, automatically signs in anonymously.
 */
export async function ensureSession(options?: { nickname?: string; region?: string }): Promise<Session> {
  const client = requireClient();
  const { data: existing, error: sessionError } = await client.auth.getSession();
  if (sessionError) throw sessionError;
  if (existing.session) return existing.session;

  if (!pendingSignIn) {
    pendingSignIn = (async () => {
      const metadata: Record<string, string> = {};
      if (options?.nickname?.trim()) metadata.nickname = options.nickname.trim();
      if (options?.region?.trim()) metadata.region = options.region.trim();

      const { data, error } = await client.auth.signInAnonymously(
        Object.keys(metadata).length > 0 ? { options: { data: metadata } } : undefined,
      );
      if (error) {
        if (error.code === 'anonymous_provider_disabled') {
          throw new Error('Supabase 대시보드에서 Anonymous Sign-Ins를 켜주세요.');
        }
        throw error;
      }
      if (!data.session) {
        throw new Error('익명 로그인 세션을 생성하지 못했습니다. Supabase Auth에서 Anonymous Sign-Ins가 켜져 있는지 확인하세요.');
      }
      return data.session;
    })().finally(() => {
      pendingSignIn = null;
    });
  }

  return pendingSignIn;
}

export async function signInWithEmail(email: string, password: string): Promise<Session> {
  const client = requireClient();
  const { data, error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  if (error) throw error;
  if (!data.session) throw new Error('로그인 세션을 받지 못했습니다.');
  return data.session;
}

export async function signUpWithEmail(email: string, password: string, nickname?: string): Promise<User | null> {
  const client = requireClient();
  const { data, error } = await client.auth.signUp({
    email: email.trim(),
    password,
    options: nickname?.trim() ? { data: { nickname: nickname.trim() } } : undefined,
  });
  if (error) throw error;
  return data.user;
}

export async function linkEmailToAnonymousUser(email: string): Promise<User | null> {
  const client = requireClient();
  const { data, error } = await client.auth.updateUser({ email: email.trim() });
  if (error) throw error;
  return data.user;
}

export async function signOutAndReenterAnonymously(): Promise<Session> {
  const client = requireClient();
  await client.auth.signOut();
  return ensureSession();
}

export async function getMyProfile(): Promise<UserProfile | null> {
  const client = requireClient();
  const session = await ensureSession();
  const { data, error } = await client
    .from('profiles')
    .select('id, nickname, region, unit, weight_kg, is_public')
    .eq('id', session.user.id)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    id: data.id,
    nickname: data.nickname,
    region: data.region,
    unit: data.unit === 'mi' ? 'mi' : 'km',
    weightKg: data.weight_kg !== null ? Number(data.weight_kg) : null,
    isPublic: Boolean(data.is_public),
  };
}

export async function updateMyProfile(patch: Partial<Omit<UserProfile, 'id'>>): Promise<UserProfile> {
  const client = requireClient();
  const session = await ensureSession();

  const payload: Record<string, unknown> = { id: session.user.id };
  if (patch.nickname !== undefined) payload.nickname = patch.nickname.trim();
  if (patch.region !== undefined) payload.region = patch.region.trim();
  if (patch.unit !== undefined) payload.unit = patch.unit;
  if (patch.weightKg !== undefined) payload.weight_kg = patch.weightKg;
  if (patch.isPublic !== undefined) payload.is_public = patch.isPublic;

  const { data, error } = await client
    .from('profiles')
    .upsert(payload, { onConflict: 'id' })
    .select('id, nickname, region, unit, weight_kg, is_public')
    .single();

  if (error) throw error;

  return {
    id: data.id,
    nickname: data.nickname,
    region: data.region,
    unit: data.unit === 'mi' ? 'mi' : 'km',
    weightKg: data.weight_kg !== null ? Number(data.weight_kg) : null,
    isPublic: Boolean(data.is_public),
  };
}
