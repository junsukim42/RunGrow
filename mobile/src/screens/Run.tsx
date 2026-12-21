import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useCourse, useDemo } from '../state';

const ACTIVE_ROUTE = '/active' as Href;
const COURSES_ROUTE = '/courses' as Href;
const HOME_ROUTE = '/' as Href;

const C = {
  ink: '#111D43',
  blue: '#3747FF',
  muted: '#69738D',
  bg: '#EEF1F8',
  soft: '#E4E8FF',
  green: '#15816B',
  red: '#E5484D',
  white: '#FFFFFF',
};

export function RunScreen() {
  const router = useRouter();
  const { preferences, toggle } = useDemo();
  const course = useCourse();

  const options = [
    {
      key: 'voice' as const,
      title: '1km마다 음성 안내',
      sub: '거리와 구간 페이스를 음성으로 알려줘요',
      on: preferences.voice,
    },
    {
      key: 'splits' as const,
      title: '자동 일시정지',
      sub: '잠시 멈추면 자동으로 기록이 일시정지돼요',
      on: preferences.splits,
    },
    {
      key: 'notifications' as const,
      title: '코스 이탈 알림',
      sub: '연동된 코스에서 벗어나면 음성으로 안내해요',
      on: preferences.notifications,
    },
  ];

  return (
    <SafeAreaView style={styles.safe} edges={['top']}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.spread}>
          <Text style={styles.title}>달리기 준비</Text>
          <Pressable accessibilityRole="button" onPress={() => router.replace(HOME_ROUTE)}>
            <Text style={styles.actionText}>닫기</Text>
          </Pressable>
        </View>

        <View style={styles.spread}>
          <Text style={styles.sectionTitle}>연동된 코스</Text>
          <Pressable accessibilityRole="button" onPress={() => router.push(COURSES_ROUTE)}>
            <Text style={styles.actionText}>코스 연동 ›</Text>
          </Pressable>
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(COURSES_ROUTE)}
          style={styles.courseCard}
        >
          <View style={styles.spread}>
            <Text style={styles.courseTitle}>{course.title}</Text>
            <Text style={styles.actionText}>변경</Text>
          </View>
          <Text style={styles.courseSub}>
            {`${course.distance} · 코스 연동 완료`}
          </Text>
        </Pressable>

        <View style={styles.whiteCard}>
          <View style={styles.mapPreview}>
            <View style={styles.mapLine} />
            <View style={[styles.mapTag, styles.startTag]}>
              <Text style={styles.mapTagText}>출발</Text>
            </View>
            <View style={[styles.mapTag, styles.endTag]}>
              <Text style={styles.mapTagText}>도착</Text>
            </View>
          </View>
        </View>

        <Text style={styles.sectionTitle}>러닝 설정</Text>
        <View style={styles.whiteCard}>
          {options.map((opt) => (
            <Pressable
              key={opt.key}
              accessibilityRole="switch"
              accessibilityState={{ checked: opt.on }}
              onPress={() => toggle(opt.key)}
              style={styles.optionRow}
            >
              <View style={styles.optionInfo}>
                <Text style={styles.optionTitle}>{opt.title}</Text>
                <Text style={styles.optionSub}>{opt.sub}</Text>
              </View>
              <Text style={[styles.toggleText, opt.on ? styles.toggleOn : styles.toggleOff]}>
                {opt.on ? '● 켜짐' : '○ 꺼짐'}
              </Text>
            </Pressable>
          ))}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => router.push(ACTIVE_ROUTE)}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>연동 코스로 러닝 시작</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingTop: 48, paddingBottom: 36, gap: 16 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: 'NotoSansKR_700Bold', fontSize: 22, color: C.ink },
  sectionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 17, color: C.ink, marginTop: 4 },
  actionText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  courseCard: { backgroundColor: C.soft, borderRadius: 24, padding: 18, gap: 6 },
  courseTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 15, color: C.blue },
  courseSub: { fontFamily: 'NotoSansKR_400Regular', fontSize: 12, color: C.muted },
  whiteCard: { backgroundColor: C.white, borderRadius: 24, padding: 16, gap: 14 },
  mapPreview: {
    height: 148,
    borderRadius: 18,
    backgroundColor: '#E6EEDF',
    overflow: 'hidden',
    justifyContent: 'center',
  },
  mapLine: {
    position: 'absolute',
    left: 26,
    right: 34,
    top: 74,
    height: 5,
    borderRadius: 4,
    backgroundColor: C.blue,
    transform: [{ rotate: '-10deg' }],
  },
  mapTag: { position: 'absolute', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  startTag: { left: 20, top: 88, backgroundColor: C.green },
  endTag: { right: 20, top: 32, backgroundColor: C.red },
  mapTagText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 10, color: C.white },
  optionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  optionInfo: { flex: 1, gap: 2 },
  optionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 13, color: C.ink },
  optionSub: { fontFamily: 'NotoSansKR_400Regular', fontSize: 11, color: C.muted },
  toggleText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12 },
  toggleOn: { color: C.blue },
  toggleOff: { color: C.muted },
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
