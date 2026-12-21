import React, { useMemo } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDemo } from '../state';

const ACTIVE_ROUTE = '/active' as Href;
const RECORDS_ROUTE = '/(tabs)/records' as Href;
const OFFLINE_ROUTE = '/offline' as Href;
const LOGIN_ROUTE = '/login' as Href;

const C = {
  ink: '#111D43',
  blue: '#3747FF',
  indigo: '#7C8BFF',
  muted: '#69738D',
  bg: '#EEF1F8',
  soft: '#E4E8FF',
  green: '#15816B',
  white: '#FFFFFF',
};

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
  return `${m}′${String(s).padStart(2, '0')}″`;
}

function formatShortDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')}`;
}

export function HomeScreen() {
  const router = useRouter();
  const { name, user, localRuns, unfinishedRun } = useDemo();

  const todayLabel = useMemo(() => {
    const now = new Date();
    const days = ['일', '월', '화', '수', '목', '금', '토'];
    return `${now.getMonth() + 1}월 ${now.getDate()}일 ${days[now.getDay()]}요일`;
  }, []);

  const stats = useMemo(() => {
    const totalMeters = localRuns.reduce((sum, r) => sum + r.distance_m, 0);
    const totalSec = localRuns.reduce((sum, r) => sum + r.moving_sec, 0);
    const avgPace = totalMeters > 0 ? Math.round((totalSec / totalMeters) * 1000) : 0;
    return {
      totalKm: (totalMeters / 1000).toFixed(1),
      count: localRuns.length,
      avgPace: formatPace(avgPace),
    };
  }, [localRuns]);

  const latestRun = localRuns[0] ?? null;
  const displayName = user?.nickname ?? name;

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.greeting}>
          <Text style={styles.dateText}>{todayLabel}</Text>
          <Text style={styles.titleText}>{`오늘도 달려볼까요,\n${displayName}님`}</Text>
        </View>

        {unfinishedRun && (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(OFFLINE_ROUTE)}
            style={styles.recoveryCard}
          >
            <View style={styles.spread}>
              <Text style={styles.recoveryTitle}>미완료 러닝 세션 발견</Text>
              <Text style={styles.recoveryAction}>이어하기 ›</Text>
            </View>
            <Text style={styles.recoveryDesc}>
              저장되지 않은 러닝 세션이 기기에 안전하게 보관되어 있어요. 눌러서 복구하거나 폐기하세요.
            </Text>
          </Pressable>
        )}

        <View style={styles.heroCard}>
          <Text style={styles.heroLabel}>이번 달 누적 거리</Text>
          <Text style={styles.heroDistance}>{`${stats.totalKm} km`}</Text>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValueDark}>{`${stats.count}회`}</Text>
              <Text style={styles.metricLabelDark}>이번 달 러닝</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValueDark}>{stats.avgPace}</Text>
              <Text style={styles.metricLabelDark}>평균 페이스</Text>
            </View>
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(LOGIN_ROUTE)}
              style={styles.metricItem}
            >
              <Text style={styles.metricValueDark}>{user ? '연결됨' : '비로그인'}</Text>
              <Text style={styles.metricLabelDark}>계정 상태</Text>
            </Pressable>
          </View>

          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(ACTIVE_ROUTE)}
            style={styles.heroButton}
          >
            <Text style={styles.heroButtonText}>지금 러닝 시작하기</Text>
          </Pressable>
        </View>

        <View style={styles.sectionHeader}>
          <Text style={styles.sectionTitle}>최근 달리기</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push(RECORDS_ROUTE)}>
            <Text style={styles.sectionAction}>전체 기록 ›</Text>
          </Pressable>
        </View>

        {latestRun ? (
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(RECORDS_ROUTE)}
            style={styles.recentCard}
          >
            <View style={styles.spread}>
              <Text style={styles.recentTitle}>오프라인 저장 러닝</Text>
              <Text style={styles.recentDistance}>{`${(latestRun.distance_m / 1000).toFixed(2)} km`}</Text>
            </View>
            <Text style={styles.recentSub}>
              {`${formatShortDate(latestRun.started_at)} · ${formatDuration(latestRun.moving_sec)} · 평균 ${formatPace(latestRun.avg_pace_sec_km)} · ${
                latestRun.sync_status === 'synced' ? '동기화됨' : '업로드 대기'
              }`}
            </Text>
          </Pressable>
        ) : (
          <View style={styles.recentCard}>
            <Text style={styles.recentTitle}>아직 저장된 러닝이 없어요</Text>
            <Text style={styles.recentSub}>
              위 ‘지금 러닝 시작하기’ 버튼을 눌러 첫 기록을 오프라인으로 저장해 보세요.
            </Text>
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingTop: 48, paddingBottom: 36, gap: 18 },
  greeting: { gap: 4 },
  dateText: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.muted },
  titleText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 24, lineHeight: 34, color: C.ink },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  recoveryCard: {
    backgroundColor: C.soft,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  recoveryTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 13, color: C.blue },
  recoveryAction: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  recoveryDesc: { fontFamily: 'NotoSansKR_400Regular', fontSize: 12, lineHeight: 18, color: C.muted },
  heroCard: {
    backgroundColor: C.ink,
    borderRadius: 24,
    padding: 20,
    gap: 14,
  },
  heroLabel: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.indigo },
  heroDistance: { fontFamily: 'NotoSansKR_900Black', fontSize: 44, lineHeight: 52, color: C.white },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  metricItem: { alignItems: 'center', flex: 1, gap: 3 },
  metricValueDark: { fontFamily: 'NotoSansKR_700Bold', fontSize: 19, color: C.white },
  metricLabelDark: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.indigo },
  heroButton: {
    backgroundColor: C.white,
    borderRadius: 16,
    height: 50,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  heroButtonText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.ink },
  sectionHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: 4 },
  sectionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 18, color: C.ink },
  sectionAction: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  recentCard: {
    backgroundColor: C.white,
    borderRadius: 24,
    padding: 18,
    gap: 6,
  },
  recentTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.ink },
  recentDistance: { fontFamily: 'NotoSansKR_700Bold', fontSize: 15, color: C.blue },
  recentSub: { fontFamily: 'NotoSansKR_400Regular', fontSize: 12, lineHeight: 18, color: C.muted },
});
