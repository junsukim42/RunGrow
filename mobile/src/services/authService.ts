import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import { supabase } from '../lib/supabase';

export type AuthUser = {
  id: string;
  email: string;
  nickname: string;
  mode: 'supabase' | 'local';
};

export type AuthResult = {
  user: AuthUser | null;
  error?: string;
  notice?: string;
};

const LOCAL_AUTH_KEY = 'rungrow_local_auth_user_v1';
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function hasWebStorage() {
  return Platform.OS === 'web' && typeof window !== 'undefined' && Boolean(window.localStorage);
}

function mapSupabaseUser(user: {
  id: string;
  email?: string | null;
  user_metadata?: Record<string, unknown>;
}): AuthUser {
  const email = user.email ?? '';
  const metaName = typeof user.user_metadata?.nickname === 'string' ? user.user_metadata.nickname.trim() : '';
  return {
    id: user.id,
    email,
    nickname: metaName || (email.split('@')[0] || '러너'),
    mode: 'supabase',
  };
}

async function readLocalUser(): Promise<AuthUser | null> {
  try {
    const raw = hasWebStorage()
      ? window.localStorage.getItem(LOCAL_AUTH_KEY)
      : await SecureStore.getItemAsync(LOCAL_AUTH_KEY);
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

async function saveLocalUser(user: AuthUser): Promise<void> {
  const raw = JSON.stringify(user);
  try {
    if (hasWebStorage()) {
      window.localStorage.setItem(LOCAL_AUTH_KEY, raw);
    } else {
      await SecureStore.setItemAsync(LOCAL_AUTH_KEY, raw);
    }
  } catch {
    // 저장소 예외 시 메모리 세션만 유지
  }
}

async function clearLocalUser(): Promise<void> {
  try {
    if (hasWebStorage()) {
      window.localStorage.removeItem(LOCAL_AUTH_KEY);
    } else {
      await SecureStore.deleteItemAsync(LOCAL_AUTH_KEY);
    }
  } catch {
    // 무시
  }
}

function makeLocalUserId(email: string): string {
  return `local-${email.replace(/[^a-z0-9]/g, '_')}`;
}

export async function getCurrentUser(): Promise<AuthUser | null> {
  if (supabase) {
    const { data } = await supabase.auth.getSession();
    return data.session?.user ? mapSupabaseUser(data.session.user) : null;
  }
  return readLocalUser();
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { user: null, error: '올바른 이메일 형식을 입력해 주세요.' };
  }
  if (password.length < 6) {
    return { user: null, error: '비밀번호는 6자 이상 입력해 주세요.' };
  }

  if (supabase) {
    const { data, error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password,
    });
    if (error) return { user: null, error: error.message };
    if (!data.user) return { user: null, error: '로그인 정보를 불러오지 못했어요.' };
    return { user: mapSupabaseUser(data.user) };
  }

  const prev = await readLocalUser();
  const user: AuthUser = {
    id: makeLocalUserId(cleanEmail),
    email: cleanEmail,
    nickname: prev?.email === cleanEmail ? prev.nickname : cleanEmail.split('@')[0] || '러너',
    mode: 'local',
  };
  await saveLocalUser(user);
  return { user, notice: '로컬 테스트 모드로 로그인했어요. (Supabase 미연결)' };
}

export async function signUpWithEmail(
  email: string,
  password: string,
  nickname: string
): Promise<AuthResult> {
  const cleanEmail = email.trim().toLowerCase();
  const cleanNickname = nickname.trim() || cleanEmail.split('@')[0] || '러너';

  if (!EMAIL_PATTERN.test(cleanEmail)) {
    return { user: null, error: '올바른 이메일 형식을 입력해 주세요.' };
  }
  if (password.length < 6) {
    return { user: null, error: '비밀번호는 6자 이상 입력해 주세요.' };
  }

  if (supabase) {
    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: { data: { nickname: cleanNickname } },
    });
    if (error) return { user: null, error: error.message };
    if (data.user && data.session) {
      return { user: mapSupabaseUser(data.user) };
    }
    return {
      user: null,
      notice: '회원가입이 완료됐어요. 이메일 인증 후 로그인해 주세요.',
    };
  }

  const user: AuthUser = {
    id: makeLocalUserId(cleanEmail),
    email: cleanEmail,
    nickname: cleanNickname,
    mode: 'local',
  };
  await saveLocalUser(user);
  return { user, notice: '로컬 테스트 계정으로 가입·로그인했어요.' };
}

export async function signOut(): Promise<void> {
  if (supabase) {
    await supabase.auth.signOut();
  }
  await clearLocalUser();
}

export function subscribeAuth(onChange: (user: AuthUser | null) => void): () => void {
  if (!supabase) return () => {};
  const { data } = supabase.auth.onAuthStateChange((_event, session) => {
    onChange(session?.user ? mapSupabaseUser(session.user) : null);
  });
  return () => {
    data.subscription.unsubscribe();
  };
}
