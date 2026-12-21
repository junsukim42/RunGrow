import React, { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { usePathname, useRouter, type Href } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { courses, type RunMode } from './data';
import {
  discardRun,
  getLocalRuns,
  getUnfinishedRun,
  initDatabase,
  saveCompletedRun as persistCompletedRun,
  startSessionRun,
  type CompleteRunInput,
  type LocalRun,
} from './db/sqlite';
import { isSupabaseConfigured } from './lib/supabase';
import {
  getCurrentUser,
  signInWithEmail,
  signOut as authSignOut,
  signUpWithEmail,
  subscribeAuth,
  type AuthResult,
  type AuthUser,
} from './services/authService';
import { startSyncListener, syncPendingRuns } from './services/syncService';
import { colors, fonts } from './theme';

const LOGIN_ROUTE = '/login' as Href;
const OFFLINE_ROUTE = '/offline' as Href;

type Preferences = { voice: boolean; splits: boolean; opponent: boolean; notifications: boolean; publicProfile: boolean };
type DemoState = {
  name: string; setName: (name: string) => void;
  mode: RunMode; setMode: (mode: RunMode) => void;
  distance: number; setDistance: (distance: number) => void;
  courseId: string; setCourseId: (id: string) => void;
  preferences: Preferences; toggle: (key: keyof Preferences) => void;
  saved: boolean; save: () => void;
  toast: (message: string) => void;
  user: AuthUser | null;
  authLoading: boolean;
  signIn: (email: string, password: string) => Promise<AuthResult>;
  signUp: (email: string, password: string, nickname: string) => Promise<AuthResult>;
  signOut: () => Promise<void>;
  localRuns: LocalRun[];
  unfinishedRun: LocalRun | null;
  refreshLocalRuns: () => Promise<void>;
  beginTrackedRun: () => Promise<LocalRun>;
  discardUnfinishedRun: () => Promise<void>;
  saveCompletedRun: (input: CompleteRunInput) => Promise<LocalRun | null>;
  syncNow: () => Promise<void>;
};

const Context = createContext<DemoState | null>(null);

export function DemoProvider({ children }: { children: ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const [name, setName] = useState('지호');
  const [mode, setMode] = useState<RunMode>('ghost');
  const [distance, setDistance] = useState(5);
  const [courseId, setCourseId] = useState<string>(courses[0].id);
  const [preferences, setPreferences] = useState<Preferences>({ voice: true, splits: true, opponent: true, notifications: true, publicProfile: false });
  const [saved, setSaved] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [localRuns, setLocalRuns] = useState<LocalRun[]>([]);
  const [unfinishedRun, setUnfinishedRun] = useState<LocalRun | null>(null);
  const [message, setMessage] = useState('');
  const timeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  const insets = useSafeAreaInsets();

  const toast = useCallback((value: string) => {
    if (timeout.current) clearTimeout(timeout.current);
    setMessage(value);
    timeout.current = setTimeout(() => setMessage(''), 2800);
  }, []);

  useEffect(() => () => {
    if (timeout.current) clearTimeout(timeout.current);
  }, []);

  const refreshLocalRuns = useCallback(async () => {
    const [runs, unfinished] = await Promise.all([getLocalRuns(), getUnfinishedRun()]);
    setLocalRuns(runs);
    setUnfinishedRun(unfinished);
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const result = await signInWithEmail(email, password);
    if (result.user) {
      setUser(result.user);
      setName(result.user.nickname);
      if (result.user.mode === 'supabase') {
        void syncPendingRuns({ onSynced: () => { void refreshLocalRuns(); } });
        toast('로그인했어요. 대기 중인 기록 동기화를 시도해요.');
      } else {
        toast('로컬 테스트 모드로 로그인했어요.');
      }
    } else if (result.error) {
      toast(result.error);
    }
    return result;
  }, [refreshLocalRuns, toast]);

  const signUp = useCallback(async (email: string, password: string, nickname: string) => {
    const result = await signUpWithEmail(email, password, nickname);
    if (result.user) {
      setUser(result.user);
      setName(result.user.nickname);
      if (result.user.mode === 'supabase') {
        void syncPendingRuns({ onSynced: () => { void refreshLocalRuns(); } });
      }
      toast('회원가입 후 로그인했어요.');
    } else if (result.notice) {
      toast(result.notice);
    } else if (result.error) {
      toast(result.error);
    }
    return result;
  }, [refreshLocalRuns, toast]);

  const signOut = useCallback(async () => {
    await authSignOut();
    setUser(null);
    toast('로그아웃했어요.');
  }, [toast]);

  const beginTrackedRun = useCallback(async () => {
    const run = await startSessionRun(user?.id ?? 'local-user');
    await refreshLocalRuns();
    toast('미완료 러닝 세션을 만들었어요. 새로고침해서 복구를 확인해 보세요.');
    return run;
  }, [refreshLocalRuns, toast, user?.id]);

  const discardUnfinishedRun = useCallback(async () => {
    if (!unfinishedRun) return;
    await discardRun(unfinishedRun.id);
    await refreshLocalRuns();
    toast('미완료 세션을 폐기했어요.');
  }, [refreshLocalRuns, toast, unfinishedRun]);

  const saveCompletedRun = useCallback(async (input: CompleteRunInput) => {
    const savedRun = await persistCompletedRun({
      ...input,
      userId: input.userId ?? user?.id ?? 'local-user',
    });
    if (!savedRun) {
      toast('100m 미만 기록은 저장하지 않고 폐기했어요.');
      await refreshLocalRuns();
      return null;
    }
    setSaved(true);
    await refreshLocalRuns();
    if (isSupabaseConfigured) {
      void syncPendingRuns({ onSynced: () => { void refreshLocalRuns(); } });
      toast('기기에 먼저 저장했고 서버 동기화를 시도해요.');
    } else {
      toast('기기에 오프라인 저장했어요. (Supabase 연결 대기)');
    }
    return savedRun;
  }, [refreshLocalRuns, toast, user?.id]);

  const syncNow = useCallback(async () => {
    if (!isSupabaseConfigured) {
      toast('Supabase 연결 전이라 기기에만 안전하게 보관 중이에요.');
      return;
    }
    const result = await syncPendingRuns({
      force: true,
      onSynced: () => { void refreshLocalRuns(); },
    });
    if (result.synced > 0) {
      toast(`${result.synced}건의 기록을 동기화했어요.`);
    } else if (result.failed > 0) {
      toast(`${result.failed}건 동기화 실패: 잠시 후 자동 재시도해요.`);
    } else {
      toast('동기화할 대기 기록이 없거나 로그인 전이에요.');
    }
  }, [refreshLocalRuns, toast]);

  useEffect(() => {
    let active = true;
    void (async () => {
      await initDatabase();
      if (!active) return;
      await refreshLocalRuns();
      const current = await getCurrentUser();
      if (!active) return;
      setUser(current);
      if (current?.nickname) setName(current.nickname);
      setAuthLoading(false);
      if (current?.mode === 'supabase') {
        void syncPendingRuns({ onSynced: () => { void refreshLocalRuns(); } });
      }
    })();

    const stopSync = startSyncListener(() => { void refreshLocalRuns(); });
    const stopAuth = subscribeAuth((nextUser) => {
      setUser(nextUser);
      if (nextUser?.nickname) setName(nextUser.nickname);
      if (nextUser?.mode === 'supabase') {
        void syncPendingRuns({ onSynced: () => { void refreshLocalRuns(); } });
      }
    });

    return () => {
      active = false;
      stopSync();
      stopAuth();
    };
  }, [refreshLocalRuns]);

  const toggle = (key: keyof Preferences) => setPreferences(current => ({ ...current, [key]: !current[key] }));
  const save = () => { setSaved(true); toast('데모 기록을 저장했어요. 기록 탭에서 확인해 보세요.'); };

  const hideQuickBar = pathname === '/login' || pathname === '/offline';
  const pendingCount = localRuns.filter((r) => r.sync_status !== 'synced').length;

  return (
    <Context.Provider
      value={{
        name, setName, mode, setMode, distance, setDistance, courseId, setCourseId,
        preferences, toggle, saved, save, toast,
        user, authLoading, signIn, signUp, signOut,
        localRuns, unfinishedRun, refreshLocalRuns, beginTrackedRun, discardUnfinishedRun, saveCompletedRun, syncNow,
      }}
    >
      {children}
      {!hideQuickBar && (
        <View
          pointerEvents="box-none"
          style={[styles.quickBar, { top: Math.max(insets.top, 10) + 6 }]}
        >
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(LOGIN_ROUTE)}
            style={styles.quickPill}
          >
            <Text style={styles.quickText}>{user ? user.nickname : '로그인'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(OFFLINE_ROUTE)}
            style={[styles.quickPill, pendingCount > 0 && styles.quickPillPending]}
          >
            <Text style={styles.quickText}>
              {pendingCount > 0 ? `대기 ${pendingCount}` : '오프라인'}
            </Text>
          </Pressable>
        </View>
      )}
      {!!message && (
        <View pointerEvents="none" style={[styles.toast, { bottom: Math.max(insets.bottom, 16) + 82 }]} accessibilityLiveRegion="polite">
          <Text style={styles.message}>{message}</Text>
        </View>
      )}
    </Context.Provider>
  );
}

export function useDemo() { const state = useContext(Context); if (!state) throw new Error('DemoProvider is required'); return state; }
export function useCourse() { const { courseId } = useDemo(); return courses.find(course => course.id === courseId) ?? courses[0]; }
const styles = StyleSheet.create({
  quickBar: { position: 'absolute', right: 12, flexDirection: 'row', gap: 6, zIndex: 90 },
  quickPill: { backgroundColor: colors.ink, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 6, opacity: 0.9 },
  quickPillPending: { backgroundColor: colors.blue },
  quickText: { color: '#FFFFFF', fontFamily: fonts.medium, fontSize: 11 },
  toast: { position: 'absolute', left: 24, right: 24, backgroundColor: colors.ink, borderRadius: 16, padding: 16, zIndex: 100 },
  message: { color: 'white', fontFamily: fonts.medium, fontSize: 12, lineHeight: 20, textAlign: 'center' },
});
