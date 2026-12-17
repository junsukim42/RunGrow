import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courses, type RunMode } from './data';
import { services } from './core/services';
import { keyValueStorage } from './core/storage';
import { ensureSession, getMyProfile, updateMyProfile } from './core/supabase/auth';
import { isSupabaseConfigured, supabase } from './core/supabase/client';
import { colors, fonts } from './theme';

const ONBOARDING_KEY = 'rungrow.onboarding.v1';
const PREFERENCES_KEY = 'rungrow.preferences.v1';
const DEFAULT_NICKNAME_RE = /^러너(?:_[0-9a-f]{4})?$/i;

type StoredOnboarding = {
  completed: boolean;
  nickname: string;
  region: string;
};

type Preferences = { voice: boolean; splits: boolean; opponent: boolean; notifications: boolean; publicProfile: boolean };
export type AccountState = {
  ready: boolean;
  userId: string | null;
  email: string | null;
  isAnonymous: boolean;
  error: string | null;
};

type AppContextState = {
  name: string; setName: (name: string) => void;
  region: string; setRegion: (region: string) => void;
  onboardingReady: boolean;
  needsOnboarding: boolean;
  completeOnboarding: (nickname: string, region?: string) => Promise<void>;
  account: AccountState;
  refreshAccount: () => Promise<void>;
  mode: RunMode; setMode: (mode: RunMode) => void;
  distance: number; setDistance: (distance: number) => void;
  courseId: string | null; setCourseId: (id: string | null) => void;
  preferences: Preferences; toggle: (key: keyof Preferences) => void;
  toast: (message: string) => void;
};

const Context = createContext<AppContextState | null>(null);

const DEFAULT_PREFERENCES: Preferences = { voice: true, splits: true, opponent: true, notifications: true, publicProfile: true };

// 설정 토글은 기기에 저장해 앱을 다시 켜도 유지한다. 리더보드 공개 여부는 서버 프로필 값이 오면 그 값을 따른다.
async function readStoredPreferences(): Promise<Partial<Preferences>> {
  try {
    const raw = await keyValueStorage.getItem(PREFERENCES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return Object.fromEntries(Object.entries(parsed).filter(([key, value]) => key in DEFAULT_PREFERENCES && typeof value === 'boolean'));
  } catch {
    return {};
  }
}

async function readStoredOnboarding(): Promise<StoredOnboarding | null> {
  try {
    const raw = await keyValueStorage.getItem(ONBOARDING_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredOnboarding>;
    if (parsed.completed && typeof parsed.nickname === 'string' && parsed.nickname.trim()) {
      return {
        completed: true,
        nickname: parsed.nickname.trim(),
        region: typeof parsed.region === 'string' && parsed.region.trim() ? parsed.region.trim() : '서울 성동구',
      };
    }
  } catch {
    // ignore malformed local cache
  }
  return null;
}

async function writeStoredOnboarding(nickname: string, region: string) {
  try {
    await keyValueStorage.setItem(
      ONBOARDING_KEY,
      JSON.stringify({ completed: true, nickname: nickname.trim(), region: region.trim() || '서울 성동구' }),
    );
  } catch {
    // ignore storage errors
  }
}

export function AppProvider({ children }: { children: ReactNode }) {
  const [name, setNameState] = useState('');
  const [region, setRegionState] = useState('서울 성동구');
  const [onboardingReady, setOnboardingReady] = useState(false);
  const [needsOnboarding, setNeedsOnboarding] = useState(false);
  const [account, setAccount] = useState<AccountState>({
    ready: !isSupabaseConfigured,
    userId: null,
    email: null,
    isAnonymous: true,
    error: null,
  });
  const [mode, setMode] = useState<RunMode>('ghost');
  const [distance, setDistance] = useState(5);
  const [courseId, setCourseId] = useState<string | null>(null);
  const [preferences, setPreferences] = useState<Preferences>(DEFAULT_PREFERENCES);
  const preferencesLoaded = useRef(false);
  const [message, setMessage] = useState('');
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  useEffect(() => {
    let active = true;
    void readStoredPreferences().then(stored => {
      if (!active) return;
      setPreferences(current => ({ ...current, ...stored }));
      preferencesLoaded.current = true;
    });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!preferencesLoaded.current) return;
    void Promise.resolve(keyValueStorage.setItem(PREFERENCES_KEY, JSON.stringify(preferences))).catch(() => undefined);
  }, [preferences]);

  const toast = useCallback((value: string) => {
    if (timeout.current) clearTimeout(timeout.current);
    setMessage(value);
    timeout.current = setTimeout(() => setMessage(''), 2800);
  }, []);

  const refreshAccount = useCallback(async (options?: { nickname?: string; region?: string }) => {
    if (!isSupabaseConfigured || !supabase) return;
    try {
      const session = await ensureSession(options);
      setAccount({
        ready: true,
        userId: session.user.id,
        email: session.user.email ?? null,
        isAnonymous: Boolean(session.user.is_anonymous),
        error: null,
      });

      const profile = await getMyProfile();
      if (profile) {
        setNameState(profile.nickname);
        setRegionState(profile.region);
        setPreferences(current => ({ ...current, publicProfile: profile.isPublic }));
        if (!session.user.is_anonymous || !DEFAULT_NICKNAME_RE.test(profile.nickname)) {
          await writeStoredOnboarding(profile.nickname, profile.region);
          setNeedsOnboarding(false);
        }
      }

      await services.syncQueue.pull().catch(() => 0);
      await services.syncQueue.flush().catch(() => undefined);
    } catch (error) {
      setAccount(current => ({
        ...current,
        ready: true,
        error: error instanceof Error ? error.message : String(error),
      }));
    }
  }, []);

  const completeOnboarding = useCallback(async (nickname: string, nextRegion = '서울 성동구') => {
    const cleanName = nickname.trim();
    const cleanRegion = nextRegion.trim() || '서울 성동구';
    if (!cleanName) throw new Error('닉네임을 입력해 주세요.');

    if (isSupabaseConfigured && supabase) {
      const session = await ensureSession({ nickname: cleanName, region: cleanRegion });
      const savedProfile = await updateMyProfile({ nickname: cleanName, region: cleanRegion });
      setAccount({
        ready: true,
        userId: session.user.id,
        email: session.user.email ?? null,
        isAnonymous: Boolean(session.user.is_anonymous),
        error: null,
      });
      setNameState(savedProfile.nickname);
      setRegionState(savedProfile.region);
      setPreferences(current => ({ ...current, publicProfile: savedProfile.isPublic }));
      await writeStoredOnboarding(savedProfile.nickname, savedProfile.region);
      setNeedsOnboarding(false);
      void services.syncQueue.pull().catch(() => 0);
      void services.syncQueue.flush().catch(() => undefined);
    } else {
      setNameState(cleanName);
      setRegionState(cleanRegion);
      await writeStoredOnboarding(cleanName, cleanRegion);
      setNeedsOnboarding(false);
    }

    toast(`환영해요, ${cleanName}님!`);
  }, [toast]);

  useEffect(() => {
    let active = true;
    (async () => {
      const stored = await readStoredOnboarding();
      if (!active) return;

      if (stored) {
        setNameState(stored.nickname);
        setRegionState(stored.region);
        setNeedsOnboarding(false);
        setOnboardingReady(true);
        if (isSupabaseConfigured) {
          void refreshAccount({ nickname: stored.nickname, region: stored.region });
        }
        return;
      }

      // Check whether an existing Supabase session already has a customized profile
      if (isSupabaseConfigured && supabase) {
        try {
          const { data } = await supabase.auth.getSession();
          if (data.session) {
            const profile = await getMyProfile();
            if (!active) return;
            if (profile && !DEFAULT_NICKNAME_RE.test(profile.nickname)) {
              setNameState(profile.nickname);
              setRegionState(profile.region);
              setPreferences(current => ({ ...current, publicProfile: profile.isPublic }));
              setAccount({
                ready: true,
                userId: data.session.user.id,
                email: data.session.user.email ?? null,
                isAnonymous: Boolean(data.session.user.is_anonymous),
                error: null,
              });
              await writeStoredOnboarding(profile.nickname, profile.region);
              setNeedsOnboarding(false);
              setOnboardingReady(true);
              void services.syncQueue.pull().catch(() => 0);
              void services.syncQueue.flush().catch(() => undefined);
              return;
            }
          }
        } catch {
          // fall through to onboarding screen
        }
      }

      if (!active) return;
      setNeedsOnboarding(true);
      setOnboardingReady(true);
    })();

    return () => { active = false; };
  }, [refreshAccount]);

  useEffect(() => {
    if (!isSupabaseConfigured || !supabase) return;

    const { data: subscription } = supabase.auth.onAuthStateChange((_event, session) => {
      if (session) {
        setAccount({
          ready: true,
          userId: session.user.id,
          email: session.user.email ?? null,
          isAnonymous: Boolean(session.user.is_anonymous),
          error: null,
        });
      }
    });

    const appSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        void services.syncQueue.flush().catch(() => undefined);
      }
    });

    return () => {
      subscription.subscription.unsubscribe();
      appSub.remove();
    };
  }, []);

  const setName = useCallback((next: string) => {
    const clean = next.trim();
    if (!clean) return;
    setNameState(clean);
    void writeStoredOnboarding(clean, region);
    if (isSupabaseConfigured) {
      void updateMyProfile({ nickname: clean }).catch(() => undefined);
    }
  }, [region]);

  const setRegion = useCallback((next: string) => {
    const clean = next.trim() || '서울 성동구';
    setRegionState(clean);
    void writeStoredOnboarding(name, clean);
    if (isSupabaseConfigured) {
      void updateMyProfile({ region: clean }).catch(() => undefined);
    }
  }, [name]);

  const toggle = useCallback((key: keyof Preferences) => {
    setPreferences(current => {
      const next = !current[key];
      if (key === 'publicProfile' && isSupabaseConfigured) {
        void updateMyProfile({ isPublic: next }).catch(() => undefined);
      }
      return { ...current, [key]: next };
    });
  }, []);

  return (
    <Context.Provider
      value={{
        name,
        setName,
        region,
        setRegion,
        onboardingReady,
        needsOnboarding,
        completeOnboarding,
        account,
        refreshAccount,
        mode,
        setMode,
        distance,
        setDistance,
        courseId,
        setCourseId,
        preferences,
        toggle,
        toast,
      }}
    >
      {children}
      {!!message && (
        <View pointerEvents="none" style={[styles.toast, { bottom: Math.max(insets.bottom, 16) + 82 }]} accessibilityLiveRegion="polite">
          <Text style={styles.message}>{message}</Text>
        </View>
      )}
    </Context.Provider>
  );
}

export function useApp() {
  const state = useContext(Context);
  if (!state) throw new Error('AppProvider is required');
  return state;
}

export function useCourse() {
  const { courseId } = useApp();
  return courses.find(course => course.id === courseId) ?? null;
}

const styles = StyleSheet.create({
  toast: { position: 'absolute', left: 24, right: 24, backgroundColor: colors.ink, borderRadius: 16, padding: 16, zIndex: 100 },
  message: { color: 'white', fontFamily: fonts.medium, fontSize: 12, lineHeight: 20, textAlign: 'center' },
});
