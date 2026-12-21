import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useRouter } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { courses } from '../data';
import { useCourse, useDemo } from '../state';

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

export function CourseScreen() {
  const router = useRouter();
  const { setCourseId, toast } = useDemo();
  const current = useCourse();

  return (
    <SafeAreaView style={styles.safe}>
      <ScrollView contentContainerStyle={styles.container}>
        <View style={styles.spread}>
          <Text style={styles.title}>코스 연동</Text>
          <Pressable accessibilityRole="button" onPress={() => router.back()}>
            <Text style={styles.actionText}>뒤로</Text>
          </Pressable>
        </View>

        <View style={styles.headerBlock}>
          <Text style={styles.badge}>코스 연동 지원</Text>
          <Text style={styles.courseTitle}>{current.title}</Text>
          <Text style={styles.courseTag}>{current.distance}</Text>
        </View>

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
          <Text style={styles.helperText}>
            코스를 연동하면 러닝 중 지도에 경로가 자동으로 표시돼요.
          </Text>
        </View>

        <Text style={styles.sectionTitle}>추천 코스 선택</Text>
        <View style={styles.list}>
          {courses.map((item) => {
            const selected = item.id === current.id;
            return (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  setCourseId(item.id);
                  toast(`‘${item.title}’ 코스를 연동했어요.`);
                }}
                style={[styles.courseOption, selected && styles.courseOptionActive]}
              >
                <View style={styles.spread}>
                  <Text style={[styles.optionTitle, selected && { color: C.blue }]}>{item.title}</Text>
                  <Text style={styles.optionDist}>{item.distance}</Text>
                </View>
              </Pressable>
            );
          })}
        </View>

        <Pressable
          accessibilityRole="button"
          onPress={() => {
toast(`‘${current.title}’ 코스를 저장하고 앱에 연동했어요.`);            router.back();
          }}
          style={styles.primaryBtn}
        >
          <Text style={styles.primaryBtnText}>코스 저장 · 앱에 연동하기</Text>
        </Pressable>
      </ScrollView>
    </SafeAreaView>
  );
}

export function CoachingScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>코칭</Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>돌아가기</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

export function DuelScreen() {
  const router = useRouter();
  return (
    <SafeAreaView style={styles.safe}>
      <View style={styles.container}>
        <Text style={styles.title}>1:1 대결</Text>
        <Pressable accessibilityRole="button" onPress={() => router.back()} style={styles.primaryBtn}>
          <Text style={styles.primaryBtnText}>돌아가기</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: C.bg },
  container: { padding: 20, paddingTop: 48, paddingBottom: 36, gap: 16 },
  spread: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: 'NotoSansKR_700Bold', fontSize: 22, color: C.ink },
  actionText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.blue },
  headerBlock: { gap: 4 },
  badge: { fontFamily: 'NotoSansKR_500Medium', fontSize: 11, color: C.blue },
  courseTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 24, color: C.ink },
  courseTag: { fontFamily: 'NotoSansKR_700Bold', fontSize: 12, color: C.green },
  whiteCard: { backgroundColor: C.white, borderRadius: 24, padding: 16, gap: 12 },
  mapPreview: {
    height: 156,
    borderRadius: 18,
    backgroundColor: '#E6EEDF',
    overflow: 'hidden',
  },
  mapLine: {
    position: 'absolute',
    left: 26,
    right: 34,
    top: 78,
    height: 5,
    borderRadius: 4,
    backgroundColor: C.blue,
    transform: [{ rotate: '-10deg' }],
  },
  mapTag: { position: 'absolute', borderRadius: 10, paddingHorizontal: 8, paddingVertical: 4 },
  startTag: { left: 20, top: 92, backgroundColor: C.green },
  endTag: { right: 20, top: 34, backgroundColor: C.red },
  mapTagText: { fontFamily: 'NotoSansKR_700Bold', fontSize: 10, color: C.white },
  helperText: { fontFamily: 'NotoSansKR_400Regular', fontSize: 12, color: C.muted },
  sectionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 17, color: C.ink, marginTop: 4 },
  list: { gap: 10 },
  courseOption: { backgroundColor: C.white, borderRadius: 18, padding: 16 },
  courseOptionActive: { backgroundColor: C.soft, borderWidth: 1, borderColor: C.blue },
  optionTitle: { fontFamily: 'NotoSansKR_700Bold', fontSize: 14, color: C.ink },
  optionDist: { fontFamily: 'NotoSansKR_500Medium', fontSize: 12, color: C.muted },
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
