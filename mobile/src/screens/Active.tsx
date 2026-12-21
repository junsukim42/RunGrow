import React, { useEffect, useRef, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDemo } from '../state';

const RECORDS_ROUTE = '/(tabs)/records' as Href;
const HOME_ROUTE = '/' as Href;

const C = {
  ink: '#111D43',
  dark2: '#233158',
  blue: '#3747FF',
  indigo: '#7C8BFF',
  pink: '#F38EAF',
  red: '#E5484D',
  green: '#15816B',
  white: '#FFFFFF',
};

function formatTimer(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

function formatPace(sec: number, meters: number): string {
  if (meters < 10) return '--';
  const paceSec = Math.round((sec / meters) * 1000);
  const m = Math.floor(paceSec / 60);
  const s = paceSec % 60;
  return `${m}′${String(s).padStart(2, '0')}″`;
}

export function ActiveScreen() {
  const router = useRouter();
  const { saveCompletedRun } = useDemo();
  const startedAtRef = useRef(new Date().toISOString());
  const [paused, setPaused] = useState(false);
  const [movingSec, setMovingSec] = useState(0);
  const [distanceM, setDistanceM] = useState(0);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      setMovingSec((prev) => prev + 1);
      setDistanceM((prev) => prev + 3); // 약 5분 33초/km 페이스 시뮬레이션
    }, 1000);
    return () => clearInterval(timer);
  }, [paused]);

  const handleFinish = async () => {
    if (saving) return;
    setSaving(true);
    setPaused(true);
    try {
      const saved = await saveCompletedRun({
        startedAt: startedAtRef.current,
        endedAt: new Date().toISOString(),
        movingSec,
        distanceM,
        calories: Math.round((distanceM / 1000) * 65),
      });
      if (saved) {
        router.replace(RECORDS_ROUTE);
      } else {
        router.replace(HOME_ROUTE);
      }
    } finally {
      setSaving(false);
    }
  };

  const avgPace = formatPace(movingSec, distanceM);

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.statusText}>
          {paused ? '● 일시정지됨' : '● 오프라인 러닝 기록 중'}
        </Text>

        <View style={styles.timeBox}>
          <Text style={styles.timeLabel}>이동 시간</Text>
          <Text style={styles.timeValue}>{formatTimer(movingSec)}</Text>
        </View>

        <View style={styles.darkCard}>
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{(distanceM / 1000).toFixed(2)}</Text>
              <Text style={styles.metricLabel}>거리 km</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{avgPace}</Text>
              <Text style={styles.metricLabel}>현재 페이스</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{avgPace}</Text>
              <Text style={styles.metricLabel}>평균 페이스</Text>
            </View>
          </View>
        </View>

        <View style={styles.darkCard}>
          <View style={styles.spread}>
            <Text style={styles.lapLabel}>100m 미만 종료 시 자동 폐기</Text>
            <Pressable
              accessibilityRole="button"
              onPress={() => {
                setDistanceM((prev) => prev + 250);
                setMovingSec((prev) => prev + 80);
              }}
              style={styles.testChip}
            >
              <Text style={styles.testChipText}>+250m 테스트</Text>
            </Pressable>
          </View>
        </View>

        <View style={styles.mapPlaceholder}>
          <View style={styles.mapLine} />
          <View style={[styles.mapTag, styles.startTag]}>
            <Text style={styles.mapTagText}>출발</Text>
          </View>
          <View style={[styles.mapTag, styles.endTag]}>
            <Text style={styles.mapTagText}>현재 위치</Text>
          </View>
          <Text style={styles.mapHint}>실기기 GPS 연동 시 경로가 실시간으로 그려져요</Text>
        </View>

        <View style={styles.ctrlRow}>
          <Pressable
            accessibilityRole="button"
            onPress={() => setPaused((prev) => !prev)}
            style={[styles.ctrlBtn, styles.pauseBtn]}
          >
            <Text style={styles.ctrlBtnText}>{paused ? '계속 달리기' : '일시정지'}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            disabled={saving}
            onPress={() => { void handleFinish(); }}
            style={[styles.ctrlBtn, styles.finishBtn, saving && styles.disabled]}
          >
            <Text style={styles.ctrlBtnText}>{saving ? '저장 중...' : '달리기 종료'}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
export function ResultScreen() {
  const router = useRouter();
  const { localRuns } = useDemo();
  const latest = localRuns[0];

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <Text style={styles.statusText}>달리기 결과</Text>
        <View style={styles.timeBox}>
          <Text style={styles.timeLabel}>총 이동 거리</Text>
          <Text style={styles.timeValue}>
            {latest ? `${(latest.distance_m / 1000).toFixed(2)} km` : '0.00 km'}
          </Text>
        </View>
        <View style={styles.darkCard}>
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {latest ? formatTimer(latest.moving_sec) : '00:00'}
              </Text>
              <Text style={styles.metricLabel}>이동 시간</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {latest ? formatPace(latest.moving_sec, latest.distance_m) : '--'}
              </Text>
              <Text style={styles.metricLabel}>평균 페이스</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>
                {latest?.sync_status === 'synced' ? '동기화됨' : '로컬 저장'}
              </Text>
              <Text style={styles.metricLabel}>저장 상태</Text>
            </View>
          </View>
        </View>
        <Pressable
          accessibilityRole="button"
          onPress={() => router.replace(HOME_ROUTE)}
          style={[styles.ctrlBtn, { backgroundColor: C.blue }]}
        >
          <Text style={styles.ctrlBtnText}>저장하고 홈으로</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.ink },
  container: { padding: 24, paddingTop: 48, paddingBottom: 36, gap: 18 },
  statusText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.indigo },
  timeBox: { gap: 2 },
  timeLabel: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.indigo },
  timeValue: { fontFamily: 'NotoSansKR_900Black', fontSize: 60, lineHeight: 70, color: C.white },
  darkCard: { backgroundColor: C.dark2, borderRadius: 24, padding: 18 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between' },
  metricItem: { flex: 1, alignItems: 'center', gap: 4 },
  metricValue: { fontFamily: 'NotoSansKR_700Bold', fontSize: 20, color: C.white },
  metricLabel: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.indigo },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  lapLabel: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.white },
  testChip: { backgroundColor: C.blue, borderRadius: 10, paddingHorizontal: 10, paddingVertical: 6 },
  testChipText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 11, color: C.white },
  mapPlaceholder: {
    height: 168,
    borderRadius: 20,
    backgroundColor: '#E6EEDF',
    justifyContent: 'flex-end',
    padding: 14,
    overflow: 'hidden',
  },
  mapLine: {
    position: 'absolute',
    left: 28,
    right: 36,
    top: 82,
    height: 5,
    borderRadius: 4,
    backgroundColor: C.blue,
    transform: [{ rotate: '-12deg' }],
  },
  mapTag: { position: 'absolute', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  startTag: { left: 20, top: 96, backgroundColor: C.green },
  endTag: { right: 20, top: 36, backgroundColor: C.red },
  mapTagText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 10, color: C.white },
  mapHint: { fontFamily: 'NotoSansKR_500Medium', fontSize: 11, color: C.ink, opacity: 0.7 },
  ctrlRow: { flexDirection: 'row', gap: 12, marginTop: 4 },
  ctrlBtn: { flex: 1, height: 54, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  pauseBtn: { backgroundColor: C.dark2 },
  finishBtn: { backgroundColor: C.red },
  disabled: { opacity: 0.6 },
  ctrlBtnText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.white },
});
