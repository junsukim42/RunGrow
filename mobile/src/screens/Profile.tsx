import React, { useMemo, useState } from 'react';
import { TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Button, Card, Header, Metrics, Preference, Row, Screen, Section, Stack, T, TextAction } from '../ui';
import { colors, fonts } from '../theme';
import { useDemo } from '../state';
import { useLocalRuns } from '../hooks/useMyRecords';
import { formatKm } from '../core/run/geo';
import { isSupabaseConfigured } from '../core/supabase/client';
import {
  linkEmailToAnonymousUser,
  signInWithEmail,
  signOutAndReenterAnonymously,
  signUpWithEmail,
} from '../core/supabase/auth';

const inputStyle = {
  minHeight: 52,
  borderWidth: 1,
  borderColor: colors.line,
  borderRadius: 12,
  paddingHorizontal: 14,
  color: colors.ink,
  fontFamily: fonts.medium,
  fontSize: 16,
} as const;

export function ProfileScreen() {
  const { name, region, account, preferences } = useDemo();
  const runs = useLocalRuns();
  const stats = useMemo(() => {
    const totalM = runs.reduce((sum, run) => sum + run.distanceM, 0);
    const syncedCount = runs.filter(run => run.syncStatus === 'synced').length;
    return {
      totalKm: formatKm(totalM),
      runCount: String(runs.length),
      syncedCount: String(syncedCount),
    };
  }, [runs]);

  const accountSummary = !isSupabaseConfigured
    ? '오프라인 모드'
    : account.email
      ? account.email
      : account.userId
        ? '익명 로그인 중'
        : account.error
          ? '연결 확인 필요'
          : '연결 중...';

  return (
    <Screen testID="screen-profile">
      <Header title="내 정보" back={false} />
      <Card>
        <Row style={{ gap: 16 }}>
          <View style={{ width: 60, height: 60, borderRadius: 30, backgroundColor: colors.soft, alignItems: 'center', justifyContent: 'center' }}>
            <T size={24} weight="bold" color={colors.blue}>{name.slice(0, 1)}</T>
          </View>
          <Stack gap={3} style={{ flex: 1 }}>
            <T size={21} weight="bold">{name}</T>
            <T size={11} color={colors.muted}>{region} · {accountSummary}</T>
          </Stack>
          <TextAction onPress={() => router.push({ pathname: '/settings', params: { section: 'profile' } })}>수정</TextAction>
        </Row>
        <Metrics items={[[stats.totalKm, '누적 km'], [stats.runCount, '달린 횟수'], [stats.syncedCount, '동기화 완료']]} />
      </Card>

      <Section title="내 러닝 설정" action="설문 다시 하기" onPress={() => router.push({ pathname: '/settings', params: { section: 'running' } })} />
      <Card>
        {[['목표', '10km 완주 · 12주 플랜'], ['달리는 날', '주 4회 · 아침'], ['좋아하는 코스', '평지 · 강변 · 5~7km'], ['지금 페이스', '1km 5~6분']].map(([label, value]) => (
          <Stack key={label} gap={4}>
            <T size={10} color={colors.muted}>{label}</T>
            <T size={13} weight="bold">{value}</T>
          </Stack>
        ))}
      </Card>

      <Section title="설정" />
      <Card>
        {[
          ['계정 · 로그인', `${accountSummary}  ›`, 'account'],
          ['워치 연결', '연결 안 됨', 'watch'],
          ['음성 코칭', preferences.voice ? '켜짐' : '꺼짐', 'running'],
          ['알림', '›', 'notifications'],
          ['친구 관리', '›', 'friends'],
          ['개인정보와 위치 공개', preferences.publicProfile ? '리더보드 공개  ›' : '비공개  ›', 'privacy'],
        ].map(([title, value, section]) => (
          <Row key={title}>
            <T size={12} weight="medium">{title}</T>
            <TextAction onPress={() => (section === 'friends' ? router.push('/duel') : router.push({ pathname: '/settings', params: { section } }))}>
              {value}
            </TextAction>
          </Row>
        ))}
      </Card>
      <T size={10} color={colors.muted} style={{ textAlign: 'center' }}>
        RunGrow · Supabase 연결 {isSupabaseConfigured ? '활성' : '비활성'}
      </T>
    </Screen>
  );
}

export function SettingsScreen() {
  const { section = 'running' } = useLocalSearchParams<{ section?: string }>();
  const { name, setName, region, setRegion, account, refreshAccount, preferences, toggle, toast } = useDemo();
  const [draft, setDraft] = useState(name);
  const [draftRegion, setDraftRegion] = useState(region);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [goal, setGoal] = useState('10km 완주');
  const [watch, setWatch] = useState(false);

  const title = ({
    profile: '프로필 수정',
    account: '계정 · 로그인',
    notifications: '알림',
    privacy: '개인정보와 위치 공개',
    watch: '워치 연결',
    running: '내 러닝 설정',
  } as Record<string, string>)[section] ?? '설정';

  const handleAuthAction = async (action: () => Promise<void>, successMessage: string) => {
    setBusy(true);
    try {
      await action();
      await refreshAccount();
      toast(successMessage);
    } catch (err) {
      toast(err instanceof Error ? err.message : '요청을 처리하지 못했어요.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <Screen testID="screen-settings">
      <Header title={title} />
      {section === 'profile' ? (
        <>
          <Card>
            <T weight="bold">어떻게 불러 드릴까요?</T>
            <TextInput accessibilityLabel="닉네임" value={draft} onChangeText={setDraft} maxLength={12} placeholder="닉네임" style={inputStyle} />
            <T size={11} color={colors.muted}>최대 12자까지 입력할 수 있어요.</T>
            <T weight="bold" style={{ marginTop: 8 }}>활동 지역 (동네 순위 기준)</T>
            <TextInput accessibilityLabel="지역" value={draftRegion} onChangeText={setDraftRegion} maxLength={30} placeholder="예: 서울 성동구" style={inputStyle} />
          </Card>
          <Button
            disabled={!draft.trim() || !draftRegion.trim()}
            onPress={() => {
              setName(draft.trim());
              setRegion(draftRegion.trim());
              router.back();
              toast('프로필을 저장했어요.');
            }}
          >
            저장하기
          </Button>
        </>
      ) : section === 'account' ? (
        <>
          <Card>
            <T weight="bold">현재 계정 상태</T>
            <T size={12} color={colors.muted}>
              {account.userId
                ? `${account.isAnonymous ? '익명 계정' : '이메일 계정'}${account.email ? ` (${account.email})` : ''}\nID: ${account.userId.slice(0, 8)}...`
                : account.error
                  ? `연결 오류: ${account.error}`
                  : '세션을 확인하고 있어요.'}
            </T>
            {account.isAnonymous && (
              <T size={11} color={colors.muted}>
                익명 계정으로도 기록 저장과 리더보드를 바로 쓸 수 있어요. 다른 기기에서도 이어서 보려면 이메일을 연결하거나 로그인하세요.
              </T>
            )}
          </Card>

          <Card>
            <T weight="bold">이메일 로그인 / 가입</T>
            <TextInput
              accessibilityLabel="이메일"
              value={email}
              onChangeText={setEmail}
              placeholder="runner@example.com"
              autoCapitalize="none"
              keyboardType="email-address"
              style={inputStyle}
            />
            <TextInput
              accessibilityLabel="비밀번호"
              value={password}
              onChangeText={setPassword}
              placeholder="비밀번호 (6자 이상)"
              secureTextEntry
              autoCapitalize="none"
              style={inputStyle}
            />
            <Button
              disabled={busy || !email.trim() || password.length < 6}
              onPress={() => handleAuthAction(async () => { await signInWithEmail(email, password); }, '이메일로 로그인했어요.')}
            >
              이메일로 로그인
            </Button>
            <Button
              tone="soft"
              disabled={busy || !email.trim() || password.length < 6}
              onPress={() => handleAuthAction(async () => { await signUpWithEmail(email, password, name); }, '회원가입 요청을 보냈어요.')}
            >
              이메일로 새로 가입
            </Button>
            {account.isAnonymous && (
              <Button
                tone="soft"
                disabled={busy || !email.trim()}
                onPress={() => handleAuthAction(async () => { await linkEmailToAnonymousUser(email); }, '인증 이메일을 보냈어요. 확인 후 전환돼요.')}
              >
                현재 익명 기록에 이메일 연결
              </Button>
            )}
          </Card>

          {account.userId && (
            <Button
              tone="soft"
              disabled={busy}
              onPress={() => handleAuthAction(async () => { await signOutAndReenterAnonymously(); }, '새 익명 세션으로 전환했어요.')}
            >
              로그아웃 (새 익명 세션 시작)
            </Button>
          )}
        </>
      ) : section === 'notifications' ? (
        <>
          <Card><Preference title="러닝 알림 받기" value={preferences.notifications} onChange={() => toggle('notifications')} /></Card>
          <Card>
            <T weight="bold">오늘의 새로운 소식</T>
            <T size={12} color={colors.muted}>오늘은 가볍게 6km만 뛰어요. 회복 러닝으로 이번 주를 시작해 보세요.</T>
            <Button tone="soft" onPress={() => router.push('/coaching')}>오늘의 코칭 보기</Button>
          </Card>
          <Card>
            <T weight="bold">서윤님과의 대결이 진행 중이에요</T>
            <T size={12} color={colors.muted}>지금 1.2km 앞서고 있어요. 함께 달려볼까요?</T>
            <Button tone="soft" onPress={() => router.push('/duel')}>대결 보기</Button>
          </Card>
        </>
      ) : section === 'privacy' ? (
        <Card>
          <Preference
            title="리더보드 프로필 공개"
            description="끄면 전체·동네 순위에서 내 기록이 다른 사람에게 보이지 않아요"
            value={preferences.publicProfile}
            onChange={() => toggle('publicProfile')}
          />
          <T size={12} color={colors.muted}>
            러닝 경로와 원본 GPS 포인트는 본인만 볼 수 있도록 서버 RLS로 보호돼요.
          </T>
        </Card>
      ) : section === 'watch' ? (
        <Card>
          <T size={22} weight="bold">손목에서도 RunGrow</T>
          <T size={12} color={colors.muted}>실제 워치 연동 없이 연결 화면을 미리 볼 수 있어요.</T>
          <Preference title="데모 워치 연결" value={watch} onChange={() => setWatch(value => !value)} />
          <T color={watch ? colors.green : colors.muted}>{watch ? '데모 워치와 연결했어요' : '연결된 기기가 없어요'}</T>
        </Card>
      ) : (
        <>
          <Card>
            <T weight="bold">나의 러닝 목표</T>
            {['5km 꾸준히 달리기', '10km 완주', '하프 마라톤 도전'].map(value => (
              <Button key={value} tone={goal === value ? 'blue' : 'soft'} onPress={() => setGoal(value)}>{value}</Button>
            ))}
            <T size={11} color={colors.muted}>목표 선택 미리보기예요. 코칭 데이터는 예시로 제공돼요.</T>
          </Card>
          <Card>
            <Preference title="음성 코칭" value={preferences.voice} onChange={() => toggle('voice')} />
            <Preference title="1km마다 구간 기록 알림" value={preferences.splits} onChange={() => toggle('splits')} />
            <Preference title="상대와의 차이 알림" value={preferences.opponent} onChange={() => toggle('opponent')} />
          </Card>
        </>
      )}
    </Screen>
  );
}
