import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDemo } from '../state';

const C = {
  ink: '#111D43',
  blue: '#3747FF',
  muted: '#69738D',
  bg: '#EEF1F8',
  line: '#DFE4EF',
  green: '#15816B',
  red: '#E5484D',
  white: '#FFFFFF',
};

const DAY_LABELS = ['일', '월', '화', '수', '목', '금', '토'];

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

function formatDateTitle(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return `${d.getMonth() + 1}.${String(d.getDate()).padStart(2, '0')} 러닝 기록`;
}

export function RecordsScreen() {
  const { localRuns, syncNow } = useDemo();
  const [period, setPeriod] = useState<'week' | 'month'>('month');
  const [syncing, setSyncing] = useState(false);

  const summary = useMemo(() => {
    const totalMeters = localRuns.reduce((sum, r) => sum + r.distance_m, 0);
    const totalSec = localRuns.reduce((sum, r) => sum + r.moving_sec, 0);
    const avgPace = totalMeters > 0 ? Math.round((totalSec / totalMeters) * 1000) : 0;
    return {
      totalKm: (totalMeters / 1000).toFixed(1),
      avgPace: formatPace(avgPace),
    };
  }, [localRuns]);

  const weeklyBars = useMemo(() => {
    const totals = [0, 0, 0, 0, 0, 0, 0];
    for (const run of localRuns) {
      const d = new Date(run.started_at);
      if (!Number.isNaN(d.getTime())) {
        totals[d.getDay()] += run.distance_m / 1000;
      }
    }
    const maxVal = Math.max(...totals, 1);
    return DAY_LABELS.map((day, idx) => ({
      day,
      km: Number(totals[idx].toFixed(1)),
      height: totals[idx] > 0 ? Math.max(12, Math.round((totals[idx] / maxVal) * 84)) : 4,
    }));
  }, [localRuns]);

  const handleSync = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      await syncNow();
    } finally {
      setSyncing(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.spread}>
          <Text style={styles.title}>기록</Text>
          <Pressable
            accessibilityRole="button"
            disabled={syncing}
            onPress={() => { void handleSync(); }}
            style={styles.syncBtn}
          >
            <Text style={styles.syncBtnText}>{syncing ? '동기화 중...' : '지금 동기화'}</Text>
          </Pressable>
        </View>

        <View style={styles.segmented}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPeriod('week')}
            style={[styles.segItem, period === 'week' && styles.segActive]}
          >
            <Text style={[styles.segText, period === 'week' && styles.segTextActive]}>주간</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPeriod('month')}
            style={[styles.segItem, period === 'month' && styles.segActive]}
          >
            <Text style={[styles.segText, period === 'month' && styles.segTextActive]}>월간</Text>
          </Pressable>
        </View>

        <View style={styles.card}>
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{`${summary.totalKm} km`}</Text>
              <Text style={styles.metricLabel}>
                {period === 'week' ? '이번 주 거리' : '이번 달 거리'}
              </Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{summary.avgPace}</Text>
              <Text style={styles.metricLabel}>평균 페이스</Text>
            </View>
          </View>
        </View>

        <View style={styles.barsWrap}>
          {weeklyBars.map((item) => (
            <View key={item.day} style={styles.barCol}>
              <Text style={styles.barVal}>{item.km > 0 ? String(item.km) : ' '}</Text>
              <View
                style={[
                  styles.bar,
                  { height: item.height, backgroundColor: item.km > 0 ? C.ink : C.line },
                ]}
              />
              <Text style={styles.barDay}>{item.day}</Text>
            </View>
          ))}
        </View>

        <View style={styles.spread}>
          <Text style={styles.sectionTitle}>러닝 히스토리</Text>
          <Text style={styles.sectionCount}>{`전체 ${localRuns.length}건`}</Text>
        </View>

        {localRuns.length === 0 ? (
          <View style={styles.card}>
            <Text style={styles.emptyText}>
              저장된 러닝 기록이 없어요. 홈에서 ‘지금 러닝 시작하기’를 눌러 기록을 남겨 보세요.
            </Text>
          </View>
        ) : (
          localRuns.map((run) => {
            const isSynced = run.sync_status === 'synced';
            const isFailed = run.sync_status === 'failed';
            const statusText = isSynced ? '저장됨' : isFailed ? `실패(${run.retry_count})` : '업로드 대기';
            const statusColor = isSynced ? C.green : isFailed ? C.red : C.muted;

            return (
              <View key={run.id} style={styles.runCard}>
                <View style={styles.spread}>
                  <View style={styles.runLeft}>
                    <Text style={styles.runTitle}>{formatDateTitle(run.started_at)}</Text>
                    <Text style={styles.runSub}>
                      {`${formatDuration(run.moving_sec)} · 평균 ${formatPace(run.avg_pace_sec_km)}`}
                    </Text>
                  </View>
                  <View style={styles.runRight}>
                    <Text style={styles.runDist}>{`${(run.distance_m / 1000).toFixed(2)} km`}</Text>
                    <Text style={[styles.runStatus, { color: statusColor }]}>{statusText}</Text>
                  </View>
                </View>
              </View>
            );
          })
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingTop: 48, paddingBottom: 36, gap: 16 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: 'NotoSansKR_700Bold', fontSize: 26, color: C.ink },
  syncBtn: { backgroundColor: C.white, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 8 },
  syncBtnText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  segmented: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 16, padding: 4, gap: 4 },
  segItem: { flex: 1, paddingVertical: 9, borderRadius: 12, alignItems: 'center' },
  segActive: { backgroundColor: C.white },
  segText: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.muted },
  segTextActive: { fontFamily: 'NotoSansKR_700Bold', color: C.ink },
  card: { backgroundColor: C.white, borderRadius: 24, padding: 18 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricItem: { flex: 1, alignItems: 'center', gap: 4 },
  metricValue: { fontFamily: 'NotoSansKR_700Bold', fontSize: 21, color: C.ink },
  metricLabel: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.muted },
  barsWrap: {
    height: 130,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-end',
    paddingHorizontal: 8,
  },
  barCol: { alignItems: 'center', gap: 6, width: 38 },
  barVal: { fontFamily: 'NotoSansKR_700Bold', fontSize: 10, color: C.muted },
  bar: { width: 26, borderRadius: 8 },
  barDay: { fontFamily: 'NotoSansKR_500Medium', fontSize: 10, color: C.muted },
  sectionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 18, color: C.ink },
  sectionCount: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  emptyText: { fontFamily: 'NotoSansKR_400Regular', fontSize: 13, lineHeight: 20, color: C.muted },
  runCard: { backgroundColor: C.white, borderRadius: 24, padding: 16 },
  runLeft: { gap: 4 },
  runTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 13, color: C.ink },
  runSub: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.muted },
  runRight: { alignItems: 'flex-end', gap: 4 },
  runDist: { fontFamily: 'NotoSansKR_700Bold', fontSize: 15, color: C.blue },
  runStatus: { fontFamily: 'NotoSansKR_700Bold', fontSize: 10 },
});
