import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';
import { isSupabaseConfigured } from '../lib/supabase';
import { useDemo } from '../state';
import { colors, fonts } from '../theme';

const OFFLINE_ROUTE = '/offline' as Href;
const HOME_ROUTE = '/' as Href;

export default function LoginScreen() {
  const router = useRouter();
  const { user, authLoading, signIn, signUp, signOut, toast } = useDemo();
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [nickname, setNickname] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorText, setErrorText] = useState('');
  const [noticeText, setNoticeText] = useState('');

  const handleClose = () => {
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace(HOME_ROUTE);
    }
  };

  const handleSubmit = async () => {
    setErrorText('');
    setNoticeText('');
    setSubmitting(true);
    try {
      const result =
        authMode === 'login'
          ? await signIn(email, password)
          : await signUp(email, password, nickname);

      if (result.error) {
        setErrorText(result.error);
      } else if (result.notice) {
        setNoticeText(result.notice);
      }

      if (result.user) {
        setPassword('');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setSubmitting(true);
    try {
      await signOut();
      setErrorText('');
      setNoticeText('');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={styles.container} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            <Text style={styles.title}>{user ? '내 계정' : '로그인'}</Text>
            <Pressable accessibilityRole="button" onPress={handleClose} style={styles.closeBtn}>
              <Text style={styles.closeText}>닫기</Text>
            </Pressable>
          </View>

          <View
            style={[
              styles.banner,
              isSupabaseConfigured ? styles.bannerOnline : styles.bannerLocal,
            ]}
          >
            <Text style={styles.bannerTitle}>
              {isSupabaseConfigured ? 'Supabase Auth 연결됨' : '로컬 테스트 모드 (Supabase 미연결)'}
            </Text>
            <Text style={styles.bannerDesc}>
              {isSupabaseConfigured
                ? '이메일 로그인 후 대기 중인 오프라인 기록이 자동 동기화돼요.'
                : '지금은 기기/브라우저에 테스트 세션만 저장되며, .env 연결 시 실제 인증으로 전환돼요.'}
            </Text>
          </View>

          {authLoading ? (
            <View style={styles.loadingBox}>
              <ActivityIndicator color={colors.blue} />
            </View>
          ) : user ? (
            <View style={styles.card}>
              <Text style={styles.cardLabel}>로그인된 계정</Text>
              <Text style={styles.userNickname}>{user.nickname}</Text>
              <Text style={styles.userEmail}>{user.email}</Text>
              <View style={styles.pillRow}>
                <View style={styles.badge}>
                  <Text style={styles.badgeText}>
                    {user.mode === 'supabase' ? 'Supabase 계정' : '로컬 테스트 계정'}
                  </Text>
                </View>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(OFFLINE_ROUTE)}
                style={styles.primaryBtn}
              >
                <Text style={styles.primaryBtnText}>오프라인 저장 · 동기화 관리</Text>
              </Pressable>

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => { void handleSignOut(); }}
                style={styles.outlineBtn}
              >
                <Text style={styles.outlineBtnText}>로그아웃</Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.card}>
              <View style={styles.segment}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setAuthMode('login'); setErrorText(''); setNoticeText(''); }}
                  style={[styles.segmentBtn, authMode === 'login' && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, authMode === 'login' && styles.segmentTextActive]}>
                    로그인
                  </Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => { setAuthMode('signup'); setErrorText(''); setNoticeText(''); }}
                  style={[styles.segmentBtn, authMode === 'signup' && styles.segmentActive]}
                >
                  <Text style={[styles.segmentText, authMode === 'signup' && styles.segmentTextActive]}>
                    회원가입
                  </Text>
                </Pressable>
              </View>

              {authMode === 'signup' && (
                <View style={styles.field}>
                  <Text style={styles.label}>닉네임</Text>
                  <TextInput
                    value={nickname}
                    onChangeText={setNickname}
                    placeholder="예: 태영"
                    placeholderTextColor="#94A3B8"
                    style={styles.input}
                  />
                </View>
              )}

              <View style={styles.field}>
                <Text style={styles.label}>이메일</Text>
                <TextInput
                  value={email}
                  onChangeText={setEmail}
                  placeholder="runner@example.com"
                  placeholderTextColor="#94A3B8"
                  autoCapitalize="none"
                  keyboardType="email-address"
                  style={styles.input}
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>비밀번호 (6자 이상)</Text>
                <TextInput
                  value={password}
                  onChangeText={setPassword}
                  placeholder="비밀번호 입력"
                  placeholderTextColor="#94A3B8"
                  secureTextEntry
                  style={styles.input}
                />
              </View>

              {!!errorText && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorText}</Text>
                </View>
              )}

              {!!noticeText && (
                <View style={styles.noticeBox}>
                  <Text style={styles.noticeText}>{noticeText}</Text>
                </View>
              )}

              <Pressable
                accessibilityRole="button"
                disabled={submitting}
                onPress={() => { void handleSubmit(); }}
                style={[styles.primaryBtn, submitting && styles.disabledBtn]}
              >
                {submitting ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.primaryBtnText}>
                    {authMode === 'login' ? '이메일로 로그인' : '회원가입 완료'}
                  </Text>
                )}
              </Pressable>

              <View style={styles.socialWrap}>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => toast('Google 로그인은 Supabase OAuth 키 설정 후 활성화돼요.')}
                  style={styles.socialBtn}
                >
                  <Text style={styles.socialBtnText}>Google로 계속하기 (설정 대기)</Text>
                </Pressable>
                <Pressable
                  accessibilityRole="button"
                  onPress={() => toast('Apple 로그인은 Apple 개발자 계정과 Supabase 연동 후 활성화돼요.')}
                  style={styles.socialBtn}
                >
                  <Text style={styles.socialBtnText}>Apple로 계속하기 (설정 대기)</Text>
                </Pressable>
              </View>

              <Pressable
                accessibilityRole="button"
                onPress={() => router.push(OFFLINE_ROUTE)}
                style={styles.linkBtn}
              >
                <Text style={styles.linkBtnText}>로그인 없이 오프라인 저장 먼저 테스트하기 →</Text>
              </Pressable>
            </View>
          )}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: colors.background },
  flex: { flex: 1 },
  container: { padding: 20, paddingBottom: 40, gap: 16 },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { fontFamily: fonts.medium, fontSize: 22, fontWeight: '700', color: colors.ink },
  closeBtn: { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 10, backgroundColor: '#E2E8F0' },
  closeText: { fontFamily: fonts.medium, fontSize: 13, color: colors.ink },
  banner: { borderRadius: 14, padding: 14, gap: 4 },
  bannerOnline: { backgroundColor: '#DCFCE7', borderWidth: 1, borderColor: '#86EFAC' },
  bannerLocal: { backgroundColor: '#FEF3C7', borderWidth: 1, borderColor: '#FCD34D' },
  bannerTitle: { fontFamily: fonts.medium, fontSize: 13, fontWeight: '700', color: colors.ink },
  bannerDesc: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 18, color: '#334155' },
  loadingBox: { paddingVertical: 48, alignItems: 'center' },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 18,
    padding: 18,
    gap: 14,
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  cardLabel: { fontFamily: fonts.medium, fontSize: 12, color: '#64748B' },
  userNickname: { fontFamily: fonts.medium, fontSize: 20, fontWeight: '700', color: colors.ink },
  userEmail: { fontFamily: fonts.medium, fontSize: 14, color: '#475569' },
  pillRow: { flexDirection: 'row' },
  badge: { backgroundColor: '#EFF6FF', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  badgeText: { fontFamily: fonts.medium, fontSize: 12, color: colors.blue },
  segment: { flexDirection: 'row', backgroundColor: '#F1F5F9', borderRadius: 12, padding: 4, gap: 4 },
  segmentBtn: { flex: 1, paddingVertical: 10, borderRadius: 9, alignItems: 'center' },
  segmentActive: { backgroundColor: '#FFFFFF' },
  segmentText: { fontFamily: fonts.medium, fontSize: 14, color: '#64748B' },
  segmentTextActive: { color: colors.ink, fontWeight: '700' },
  field: { gap: 6 },
  label: { fontFamily: fonts.medium, fontSize: 13, color: '#334155' },
  input: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingHorizontal: 14,
    paddingVertical: 12,
    fontFamily: fonts.medium,
    fontSize: 14,
    color: colors.ink,
    backgroundColor: '#F8FAFC',
  },
  errorBox: { backgroundColor: '#FEE2E2', borderRadius: 10, padding: 10 },
  errorText: { fontFamily: fonts.medium, fontSize: 12, color: '#B91C1C' },
  noticeBox: { backgroundColor: '#EFF6FF', borderRadius: 10, padding: 10 },
  noticeText: { fontFamily: fonts.medium, fontSize: 12, color: '#1D4ED8' },
  primaryBtn: {
    backgroundColor: colors.blue,
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
  },
  disabledBtn: { opacity: 0.6 },
  primaryBtnText: { fontFamily: fonts.medium, fontSize: 15, fontWeight: '700', color: '#FFFFFF' },
  outlineBtn: {
    borderWidth: 1,
    borderColor: '#CBD5E1',
    borderRadius: 12,
    paddingVertical: 13,
    alignItems: 'center',
  },
  outlineBtnText: { fontFamily: fonts.medium, fontSize: 14, color: '#334155' },
  socialWrap: { gap: 8, paddingTop: 4 },
  socialBtn: {
    borderWidth: 1,
    borderColor: '#E2E8F0',
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
  socialBtnText: { fontFamily: fonts.medium, fontSize: 13, color: '#64748B' },
  linkBtn: { paddingVertical: 6, alignItems: 'center' },
  linkBtnText: { fontFamily: fonts.medium, fontSize: 13, color: colors.blue },
});
