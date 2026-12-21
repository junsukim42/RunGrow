import React, { useEffect, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import NetInfo from '@react-native-community/netinfo';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { GpsPoint, RunLap } from '../db/sqlite';
import { isSupabaseConfigured } from '../lib/supabase';
import { useDemo } from '../state';
import { colors, fonts } from '../theme';

const LOGIN_ROUTE = '/login' as Href;
const HOME_ROUTE = '/' as Href;

const SAMPLE_LAPS: RunLap[] = [
  { lap_no: 1, distance_m: 1000, duration_sec: 325 },
  { lap_no: 2, distance_m: 250, duration_sec: 85 },
];

function createSamplePoints(): GpsPoint[] {
  const base = Date.now() - 410_000;
  return [
    { t: base, lat: 37.5162, lng: 127.1215, acc: 5, alt: 28, speed: 3.0 },
    { t: base + 80_000, lat: 37.5176, lng: 127.1228, acc: 4, alt: 29, speed: 3.1 },
    { t: base + 160_000, lat: 37.5191, lng: 127.1241, acc: 5, alt: 29, speed: 3.0 },
    { t: base + 240_000, lat: 37.5205, lng: 127.1252, acc: 6, alt: 30, speed: 3.1 },
    { t: base + 325_000, lat: 37.5218, lng: 127.1264, acc: 4, alt: 30, speed: 3.0 },
    { t: base + 410_000, lat: 37.5229, lng: 127.1275, acc: 5, alt: 29, speed: 2.9 },
  ];
}

function formatDuration(sec: number): string {
  const safe = Math.max(0, Math.round(sec));
  const m = Math.floor(safe / 60);
  const s = safe % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function formatPace(secPerKm: number): string {
  if (!secPerKm || secPerKm <= 0) return '--';
  const m = Math.floor(secPerKm / 60);
  const s = secPerKm % 60;
  return `${m}'${String(s).padStart(2, '0')}"/km`;
}

function formatDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
}

export default function OfflineScreen() {
  const router = useRouter();
  const {
    user,
    localRuns,
    unfinishedRun,
    saveCompletedRun,
    beginTrackedRun,
    discardUnfinishedRun,
    syncNow,
  } = useDemo();
  const [isOnline, setIsOnline] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    void NetInfo.fetch().then((state) => {
      if (active) setIsOnline(state.isConnected === true && state.isInternetReachable !== false);
    });
    const unsub = NetInfo.addEventListener((state) => {
      setIsOnline(state.isConnected === true && state.isInternetReachable !== false);
    });
    return () => {
      active = false;
      unsub();
    };
  }, []);

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(HOME_ROUTE);
    }
  };

  const pendingCount = localRuns.filter((r) => r.sync_status === 'pending').length;
  const syncedCount = localRuns.filter((r) => r.sync_status === 'synced').length;
  const failedCount = localRuns.filter((r) => r.sync_status === 'failed').length;

  const handleSaveSampleRun = async () => {
    setBusy(true);
    try {
      await saveCompletedRun({
        startedAt: new Date(Date.now() - 410_000).toISOString(),
        endedAt: new Date().toISOString(),
        movingSec: 410,
        distanceM: 1250,
        calories: 82,
        laps: SAMPLE_LAPS,
        points: createSamplePoints(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSaveShortRun = async () => {
    setBusy(true);
    try {
      await saveCompletedRun({
        startedAt: new Date(Date.now() - 25_000).toISOString(),
        endedAt: new Date().toISOString(),
        movingSec: 25,
        distanceM: 50,
      });
    } finally {
      setBusy(false);
    }
  };

  const handleStartUnfinished = async () => {
    setBusy(true);
    try {
      await beginTrackedRun();
    } finally {
      setBusy(false);
    }
  };

  const handleFinishUnfinished = async () => {
    if (!unfinishedRun) return;
    setBusy(true);
    try {
      await saveCompletedRun({
        id: unfinishedRun.id,
        startedAt: unfinishedRun.started_at,
        endedAt: new Date().toISOString(),
        movingSec: 410,
        distanceM: 1250,
        calories: 82,
        laps: SAMPLE_LAPS,
        points: createSamplePoints(),
      });
    } finally {
      setBusy(false);
    }
  };

  const handleSync = async () => {
    setBusy(true);
    try {
      await syncNow();
    } finally {
      setBusy(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.header}>
          <Text style={styles.title}>오프라인 저장 · 동기화</Text>
          <Pressable accessibilityRole="button" onPress={handleClose} style={styles.closeBtn}>
            <Text style={styles.closeText}>닫기</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.statusGrid}>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>네트워크</Text>
              <Text style={styles.statValue}>
                {isOnline === null ? '확인 중' : isOnline ? '온라인' : '오프라인'}
              </Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(LOGIN_ROUTE)}
              style={styles.statBox}
            >
              <Text style={styles.statLabel}>계정 (눌러서 이동)</Text>
              <Text style={styles.statValue}>{user ? user.nickname : '비로그인'}</Text>
            </Pressable>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>Supabase 서버</Text>
              <Text style={styles.statValue}>
                {isSupabaseConfigured ? '연결됨' : '미연결 (로컬)'}
              </Text>
            </View>
            <View style={styles.statBox}>
              <Text style={styles.statLabel}>대기 / 완료 / 실패</Text>
              <Text style={styles.statValue}>{`${pendingCount} / ${syncedCount} / ${failedCount}`}</Text>
            </View>
          </View>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => { void handleSync(); }}
            style={[styles.primaryBtn, busy && styles.disabledBtn]}
          >
            <Text style={styles.primaryBtnText}>지금 동기화 시도</Text>
          </Pressable>
        </View>

        {unfinishedRun && (
          <View style={styles.recoveryCard}>
            <Text style={styles.recoveryTitle}>미완료 러닝 세션 발견</Text>
            <Text style={styles.recoveryDesc}>
              {`시작 시각: ${formatDate(unfinishedRun.started_at)} · 앱 재시작 후에도 세션이 복구됐어요.`}
            </Text>
            <View style={styles.rowBtns}>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => { void handleFinishUnfinished(); }}
                style={[styles.primaryBtn, styles.flexBtn]}
              >
                <Text style={styles.primaryBtnText}>이어서 1.25km 저장</Text>
              </Pressable>
              <Pressable
                accessibilityRole="button"
                disabled={busy}
                onPress={() => { void discardUnfinishedRun(); }}
                style={[styles.outlineBtn, styles.flexBtn]}
              >
                <Text style={styles.outlineBtnText}>세션 폐기</Text>
              </Pressable>
            </View>
          </View>
        )}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>오프라인 저장 빠른 테스트</Text>
          <Text style={styles.helperText}>
            웹에서는 localStorage, 실기기 Dev Client에서는 op-sqlite에 저장돼요. 새로고침(F5)해도 기록이 남아 있으면 정상입니다.
          </Text>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => { void handleSaveSampleRun(); }}
            style={[styles.actionBtn, busy && styles.disabledBtn]}
          >
            <Text style={styles.actionBtnText}>테스트 러닝 저장 (1.25km · GPS 경로 포함)</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => { void handleSaveShortRun(); }}
            style={[styles.outlineBtn, busy && styles.disabledBtn]}
          >
            <Text style={styles.outlineBtnText}>100m 미만 폐기 테스트 (50m)</Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            disabled={busy}
            onPress={() => { void handleStartUnfinished(); }}
            style={[styles.outlineBtn, busy && styles.disabledBtn]}
          >
            <Text style={styles.outlineBtnText}>미완료 세션 만들기 (재시작 복구 확인용)</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{`로컬 저장된 러닝 기록 (${localRuns.length}건)`}</Text>
          {localRuns.length === 0 ? (
            <Text style={styles.emptyText}>
              아직 저장된 기록이 없어요. 위 테스트 버튼을 눌러 오프라인 저장을 확인해 보세요.
            </Text>
          ) : (
            <View style={styles.runList}>
              {localRuns.map((run) => {
                const badgeStyle =
                  run.sync_status === 'synced'
                    ? styles.badgeSynced
                    : run.sync_status === 'failed'
                      ? styles.badgeFailed
                      : styles.badgePending;
                const badgeText =
                  run.sync_status === 'synced'
                    ? '동기화됨'
                    : run.sync_status === 'failed'
                      ? `실패 (${run.retry_count}회)`
                      : '업로드 대기';

                return (
                  <View key={run.id} style={styles.runItem}>
                    <View style={styles.runTop}>
                      <Text style={styles.runDistance}>
                        {`${(run.distance_m / 1000).toFixed(2)} km`}
                      </Text>
                      <View style={[styles.statusBadge, badgeStyle]}>
                        <Text style={styles.statusBadgeText}>{badgeText}</Text>
                      </View>
                    </View>
                    <Text style={styles.runMeta}>
                      {`${formatDate(run.started_at)} · ${formatDuration(run.moving_sec)} · ${formatPace(run.avg_pace_sec_km)}`}
                    </Text>
                    <Text style={styles.runSub}>
                      {`경로: ${run.route_wkt ? '있음' : '요약만'} · ID: ${run.id.slice(0, 8)}`}
                    </Text>
                  </View>
                );
              })}
            </View>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  container: { padding: 20, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.medium, fontSize: 20, fontWeight: '700', color: colors.ink },
  closeBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#E2E8F0' },
  closeText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 16,
    gap: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  statusGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 10 },
  statBox: {
    width: '48%',
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#E2E8F0',
    gap: 4,
  },
  statLabel: { fontFamily: fonts.medium, fontSize: 11, color: '#64748B' },
  statValue: { fontFamily: fonts.medium, fontSize: 14, fontWeight: '700', color: colors.ink },
  recoveryCard: {
    backgroundColor: '#FEF3C7',
    borderRadius: 18,
    padding: 16,
    gap: 10,
    borderWidth: 1,
    borderColor: '#FCD34D',
  },
  recoveryTitle: { fontFamily: fonts.medium, fontSize: 15, fontWeight: '700', color: colors.ink },
  recoveryDesc: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: '#334155' },
  rowBtns: { flexDirection: 'row', gap: 8 },
  flexBtn: { flex: 1 },
  sectionTitle: { fontFamily: fonts.medium, fontSize: 15, fontWeight: '700', color: colors.ink },
  helperText: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: '#64748B' },
  primaryBtn: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  primaryBtnText: { fontFamily: fonts.medium, fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
  actionBtn: {
    backgroundColor: colors.ink,
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  actionBtnText: { fontFamily: fonts.medium, fontSize: 13, fontWeight: '700', color: '#FFFFFF' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
  },
  outlineBtnText: { fontFamily: fonts.medium, fontSize: 13, color: '#334155' },
  disabledBtn: { opacity: 0.6 },
  emptyText: { fontFamily: fonts.medium, fontSize: 13, color: '#64748B', paddingVertical: 8 },
  runList: { gap: 10 },
  runItem: {
    backgroundColor: '#F8FAFC',
    borderRadius: 12,
    padding: 12,
    gap: 4,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  runTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  runDistance: { fontFamily: fonts.medium, fontSize: 16, fontWeight: '700', color: colors.ink },
  statusBadge: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 3 },
  badgePending: { backgroundColor: '#FEF3C7' },
  badgeSynced: { backgroundColor: '#DCFCE7' },
  badgeFailed: { backgroundColor: '#FEE2E2' },
  statusBadgeText: { fontFamily: fonts.medium, fontSize: 11, color: colors.ink },
  runMeta: { fontFamily: fonts.medium, fontSize: 12, color: '#334155' },
  runSub: { fontFamily: fonts.medium, fontSize: 11, color: '#64748B' },
});
