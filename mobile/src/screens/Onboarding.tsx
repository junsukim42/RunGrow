import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, StyleSheet, TextInput, View } from 'react-native';
import { Button, Card, Screen, Stack, T } from '../ui';
import { colors, fonts } from '../theme';
import { useDemo } from '../state';
import { isSupabaseConfigured } from '../core/supabase/client';
import { signInWithEmail } from '../core/supabase/auth';

export function OnboardingScreen() {
  const { completeOnboarding, refreshAccount, toast } = useDemo();
  const [nickname, setNickname] = useState('');
  const [region, setRegion] = useState('서울 성동구');
  const [showEmailLogin, setShowEmailLogin] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    const trimmed = nickname.trim();
    if (!trimmed || saving) return;
    setSaving(true);
    setError(null);
    try {
      await completeOnboarding(trimmed, region);
    } catch (err) {
      setError(err instanceof Error ? err.message : '닉네임을 저장하지 못했어요. 다시 시도해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  const handleEmailSignIn = async () => {
    if (!email.trim() || password.length < 6 || saving) return;
    setSaving(true);
    setError(null);
    try {
      await signInWithEmail(email, password);
      await refreshAccount();
      toast('이메일 계정으로 로그인했어요.');
    } catch (err) {
      setError(err instanceof Error ? err.message : '로그인하지 못했어요. 이메일과 비밀번호를 확인해 주세요.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={{ flex: 1 }}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen
        testID="screen-onboarding"
        footer={
          !showEmailLogin ? (
            <Button
              testID="onboarding-submit"
              disabled={!nickname.trim() || saving}
              onPress={handleSave}
            >
              {saving ? '저장하는 중...' : '저장하고 시작하기'}
            </Button>
          ) : (
            <Button
              disabled={!email.trim() || password.length < 6 || saving}
              onPress={handleEmailSignIn}
            >
              {saving ? '로그인하는 중...' : '이메일로 로그인'}
            </Button>
          )
        }
      >
        <Stack gap={10} style={{ paddingTop: 24 }}>
          <View style={styles.badge}>
            <T size={11} weight="bold" color={colors.blue}>RUNGROW</T>
          </View>
          <T size={28} weight="black">
            {showEmailLogin ? '다시 오셨군요!\n로그인해 주세요' : '반가워요!\n닉네임을 정해 주세요'}
          </T>
          <T size={13} color={colors.muted}>
            {showEmailLogin
              ? '기존에 사용하던 이메일 계정으로 러닝 기록을 불러올게요.'
              : '별도 가입 없이 바로 시작할 수 있어요. 닉네임은 내 정보와 리더보드에 표시돼요.'}
          </T>
        </Stack>

        {!showEmailLogin ? (
          <Card>
            <Stack gap={6}>
              <T size={13} weight="bold">닉네임</T>
              <TextInput
                testID="onboarding-nickname-input"
                accessibilityLabel="닉네임"
                value={nickname}
                onChangeText={setNickname}
                maxLength={12}
                placeholder="예: 지호"
                placeholderTextColor={colors.muted}
                autoFocus
                returnKeyType="done"
                onSubmitEditing={handleSave}
                style={styles.input}
              />
              <T size={11} color={colors.muted}>1~12자까지 입력할 수 있고, 나중에 언제든 바꿀 수 있어요.</T>
            </Stack>

            <Stack gap={6} style={{ marginTop: 6 }}>
              <T size={13} weight="bold">활동 지역 (선택)</T>
              <TextInput
                testID="onboarding-region-input"
                accessibilityLabel="활동 지역"
                value={region}
                onChangeText={setRegion}
                maxLength={30}
                placeholder="예: 서울 성동구"
                placeholderTextColor={colors.muted}
                style={styles.input}
              />
              <T size={11} color={colors.muted}>우리 동네 리더보드 순위 기준으로 사용돼요.</T>
            </Stack>
          </Card>
        ) : (
          <Card>
            <Stack gap={8}>
              <T size={13} weight="bold">이메일</T>
              <TextInput
                accessibilityLabel="이메일"
                value={email}
                onChangeText={setEmail}
                placeholder="runner@example.com"
                placeholderTextColor={colors.muted}
                autoCapitalize="none"
                keyboardType="email-address"
                style={styles.input}
              />
              <T size={13} weight="bold" style={{ marginTop: 4 }}>비밀번호</T>
              <TextInput
                accessibilityLabel="비밀번호"
                value={password}
                onChangeText={setPassword}
                placeholder="비밀번호 (6자 이상)"
                placeholderTextColor={colors.muted}
                secureTextEntry
                autoCapitalize="none"
                onSubmitEditing={handleEmailSignIn}
                style={styles.input}
              />
            </Stack>
          </Card>
        )}

        {!!error && (
          <Card tone="soft">
            <T size={12} weight="medium" color={colors.ink}>{error}</T>
          </Card>
        )}

        {isSupabaseConfigured && (
          <Pressable
            accessibilityRole="button"
            onPress={() => {
              setError(null);
              setShowEmailLogin(prev => !prev);
            }}
            style={styles.switchLink}
          >
            <T size={12} weight="medium" color={colors.muted}>
              {showEmailLogin ? '처음이라면? ' : '이미 이메일 계정이 있나요? '}
              <T size={12} weight="bold" color={colors.blue}>
                {showEmailLogin ? '닉네임으로 바로 시작' : '로그인'}
              </T>
            </T>
          </Pressable>
        )}
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  badge: {
    alignSelf: 'flex-start',
    backgroundColor: colors.soft,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 12,
  },
  input: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: colors.ink,
    fontFamily: fonts.medium,
    fontSize: 16,
    backgroundColor: colors.white,
  },
  switchLink: {
    alignItems: 'center',
    paddingVertical: 8,
  },
});
