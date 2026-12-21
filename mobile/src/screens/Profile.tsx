import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDemo } from '../state';

const SETTINGS_ROUTE = '/settings' as Href;
const LOGIN_ROUTE = '/login' as Href;
const OFFLINE_ROUTE = '/offline' as Href;

const C = {
  ink: '#111D43',
  blue: '#3747FF',
  muted: '#69738D',
  bg: '#EEF1F8',
  line: '#DFE4EF',
  soft: '#E4E8FF',
  green: '#15816B',
  white: '#FFFFFF',
};

export function ProfileScreen() {
  const router = useRouter();
  const { name, user, localRuns, preferences, toggle, signOut, syncNow, toast } = useDemo();

  const stats = useMemo(() => {
    const totalKm = (localRuns.reduce((sum, r) => sum + r.distance_m, 0) / 1000).toFixed(1);
    const pending = localRuns.filter((r) => r.sync_status !== 'synced').length;
    return { totalKm, count: localRuns.length, pending };
  }, [localRuns]);

  const displayName = user?.nickname ?? name;
  const initial = displayName.slice(0, 1) || '러';

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.spread}>
          <Text style={styles.title}>내 정보</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push(SETTINGS_ROUTE)}>
            <Text style={styles.actionText}>내 정보 수정</Text>
          </Pressable>
        </View>

        <View style={styles.whiteCard}>
          <View style={styles.identityRow}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initial}</Text>
            </View>
            <View style={styles.identityInfo}>
              <Text style={styles.nameText}>{displayName}</Text>
              <Text style={styles.subText}>
                {user ? user.email : '단위: km · 비로그인 로컬 모드'}
              </Text>
            </View>
          </View>

          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{stats.totalKm}</Text>
              <Text style={styles.metricLabel}>이번 달 km</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{String(stats.count)}</Text>
              <Text style={styles.metricLabel}>달린 횟수</Text>
            </View>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{String(stats.pending)}</Text>
              <Text style={styles.metricLabel}>업로드 대기</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>건강 앱 및 동기화</Text>
        <View style={styles.whiteCard}>
          <Pressable
            accessibilityRole="button"
            onPress={() => { void syncNow(); }}
            style={styles.spread}
          >
            <Text style={styles.rowLabel}>기록 동기화 상태</Text>
            <Text style={[styles.rowValue, { color: stats.pending === 0 ? C.green : C.blue }]}>
              {stats.pending === 0 ? '최신 상태' : `대기 ${stats.pending}건 · 동기화`}
            </Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            onPress={() => router.push(OFFLINE_ROUTE)}
            style={styles.spread}
          >
            <Text style={styles.rowLabel}>오프라인 저장소 관리</Text>
            <Text style={styles.rowArrow}>›</Text>
          </Pressable>
        </View>

        <Text style={styles.sectionTitle}>프라이버시 및 계정</Text>
        <View style={styles.whiteCard}>
          <Pressable
            accessibilityRole="switch"
            accessibilityState={{ checked: !preferences.publicProfile }}
            onPress={() => toggle('publicProfile')}
            style={styles.spread}
          >
            <View style={styles.privacyText}>
              <Text style={styles.rowLabelBold}>출발·도착 위치 숨기기</Text>
              <Text style={styles.subText}>
                기록 공유 시 처음과 끝 200m를 가려 집 주소 노출을 막아요.
              </Text>
            </View>
            <Text style={[styles.rowValue, { color: !preferences.publicProfile ? C.blue : C.muted }]}>
              {!preferences.publicProfile ? '● 켜짐' : '○ 꺼짐'}
            </Text>
          </Pressable>

          <Pressable
            accessibilityRole="button"
            onPress={() => toast('위치 권한은 기기 설정에서 언제든 변경할 수 있어요.')}
            style={styles.spread}
          >
            <Text style={styles.rowLabel}>위치정보 수집·이용 동의 관리</Text>
            <Text style={styles.rowArrow}>›</Text>
          </Pressable>

          {user ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => { void signOut(); }}
              style={styles.spread}
            >
              <Text style={styles.rowLabel}>로그아웃</Text>
              <Text style={styles.rowArrow}>›</Text>
            </Pressable>
          ) : (
            <Pressable
              accessibilityRole="button"
              onPress={() => router.push(LOGIN_ROUTE)}
              style={styles.spread}
            >
              <Text style={[styles.rowLabel, { color: C.blue }]}>로그인 / 회원가입</Text>
              <Text style={styles.rowArrow}>›</Text>
            </Pressable>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

export function SettingsScreen() {
  const router = useRouter();
  const { name, setName, preferences, toggle, toast } = useDemo();
  const [nickname, setNickname] = useState(name);
  const [unit, setUnit] = useState<'km' | 'mi'>('km');
  const [weight, setWeight] = useState('70.0');

  const handleSave = () => {
    const trimmed = nickname.trim();
    if (trimmed) setName(trimmed);
    toast('프로필 변경사항을 저장했어요.');
    router.back();
  };

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.spread}>
          <Text style={styles.title}>내 정보 수정</Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <Text style={styles.actionText}>취소</Text>
          </Pressable>
        </View>

        <View style={styles.whiteCard}>
          <Text style={styles.cardHeading}>기본 프로필</Text>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>닉네임</Text>
            <TextInput
              value={nickname}
              onChangeText={setNickname}
              placeholder="닉네임 입력"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>거리 단위</Text>
            <View style={styles.segmented}>
              {(['km', 'mi'] as const).map((item) => (
                <Pressable
                  key={item}
                  accessibilityRole="button"
                  onPress={() => setUnit(item)}
                  style={[styles.segItem, unit === item && styles.segActive]}
                >
                  <Text style={[styles.segText, unit === item && styles.segTextActive]}>{item}</Text>
                </Pressable>
              ))}
            </View>
          </View>

          <View style={styles.field}>
            <Text style={styles.fieldLabel}>체중 (kg)</Text>
            <TextInput
              value={weight}
              onChangeText={setWeight}
              keyboardType="decimal-pad"
              placeholder="70.0"
              placeholderTextColor={C.muted}
              style={styles.input}
            />
          </View>
        </View>

        <View style={styles.whiteCard}>
          <Text style={styles.cardHeading}>기본 러닝 설정</Text>
          <Pressable accessibilityRole="switch" onPress={() => toggle('voice')} style={styles.spread}>
            <Text style={styles.rowLabel}>1km 음성 안내</Text>
            <Text style={[styles.rowValue, { color: preferences.voice ? C.blue : C.muted }]}>
              {preferences.voice ? '● 켜짐' : '○ 꺼짐'}
            </Text>
          </Pressable>
          <Pressable accessibilityRole="switch" onPress={() => toggle('splits')} style={styles.spread}>
            <Text style={styles.rowLabel}>자동 일시정지</Text>
            <Text style={[styles.rowValue, { color: preferences.splits ? C.blue : C.muted }]}>
              {preferences.splits ? '● 켜짐' : '○ 꺼짐'}
            </Text>
          </Pressable>
        </View>

        <Pressable accessibilityRole="button" onPress={handleSave} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>변경사항 저장</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingTop: 48, paddingBottom: 36, gap: 16 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  title: { fontFamily: 'NotoSansKR_700Bold', fontSize: 22, color: C.ink },
  sectionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 17, color: C.ink, marginTop: 4 },
  actionText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  whiteCard: { backgroundColor: C.white, borderRadius: 24, padding: 18, gap: 14 },
  identityRow: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  avatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: C.soft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 22, color: C.blue },
  identityInfo: { flex: 1, gap: 2 },
  nameText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 20, color: C.ink },
  subText: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.muted, lineHeight: 16 },
  metricsRow: { flexDirection: 'row', justifyContent: 'space-between', paddingTop: 4 },
  metricItem: { flex: 1, alignItems: 'center', gap: 3 },
  metricValue: { fontFamily: 'NotoSansKR_700Bold', fontSize: 20, color: C.ink },
  metricLabel: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.muted },
  rowLabel: { fontFamily: 'NotoSansKR_500Medium', fontSize: 13, color: C.ink },
  rowLabelBold: { fontFamily: 'NotoSansKR_700Bold', fontSize: 13, color: C.ink },
  rowValue: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12 },
  rowArrow: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.muted },
  privacyText: { flex: 1, gap: 2 },
  cardHeading: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.ink },
  field: { gap: 6 },
  fieldLabel: { fontFamily: 'NotoSansKR_700Bold', fontSize: 11, color: C.muted },
  input: {
    backgroundColor: C.bg,
    borderRadius: 12,
    height: 44,
    paddingHorizontal: 14,
    fontFamily: 'NotoSansKR_500Medium',
    fontSize: 13,
    color: C.ink,
  },
  segmented: { flexDirection: 'row', backgroundColor: C.line, borderRadius: 14, padding: 4, gap: 4 },
  segItem: { flex: 1, paddingVertical: 8, borderRadius: 10, alignItems: 'center' },
  segActive: { backgroundColor: C.white },
  segText: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.muted },
  segTextActive: { fontFamily: 'NotoSansKR_700Bold', color: C.ink },
  primaryBtn: {
    backgroundColor: C.blue,
    borderRadius: 16,
    height: 52,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 4,
  },
  primaryBtnText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.white },
});
