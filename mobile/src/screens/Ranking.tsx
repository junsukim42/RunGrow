import React, { useCallback, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Header, Runner, Screen, Section, Segments, T } from '../ui';
import { leaderboard as demoLeaderboard } from '../data';
import { colors } from '../theme';
import { useDemo } from '../state';
import { services } from '../core/services';
import type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope } from '../core/contracts/social';
import { formatDuration, formatKm } from '../core/run/geo';

const SCOPE_OPTIONS = ['전체', '친구', '우리 동네'] as const;
type ScopeLabel = (typeof SCOPE_OPTIONS)[number];
const METRIC_OPTIONS = ['5km 기록', '이번 달 거리'] as const;
type MetricLabel = (typeof METRIC_OPTIONS)[number];

const toScope = (label: ScopeLabel): LeaderboardScope =>
  label === '전체' ? 'all' : label === '친구' ? 'friends' : 'region';

const toMetric = (label: MetricLabel): LeaderboardMetric =>
  label === '5km 기록' ? 'best_time' : 'monthly_distance';

export function RankingScreen() {
  const [scopeLabel, setScopeLabel] = useState<ScopeLabel>('전체');
  const [metricLabel, setMetricLabel] = useState<MetricLabel>('5km 기록');
  const { name, region, saved } = useDemo();
  const [entries, setEntries] = useState<LeaderboardEntry[]>([]);
  const [loading, setLoading] = useState(services.social.isReal);
  const [error, setError] = useState<string | null>(null);

  const loadLeaderboard = useCallback(() => {
    if (!services.social.isReal) return () => {};
    let active = true;
    setLoading(true);
    setError(null);
    services.social
      .getLeaderboard(toScope(scopeLabel), 5, toMetric(metricLabel))
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch((err) => {
        if (active) setError(err instanceof Error ? err.message : '순위를 불러오지 못했어요.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => { active = false; };
  }, [scopeLabel, metricLabel]);

  useFocusEffect(loadLeaderboard);

  if (!services.social.isReal) {
    const rows =
      scopeLabel === '친구'
        ? demoLeaderboard.filter(item => ['1,283', '1,284', '1,285'].includes(item.rank))
        : scopeLabel === '우리 동네'
          ? demoLeaderboard.filter(item => item.me || item.name === '오세린')
          : demoLeaderboard;
    return (
      <Screen testID="screen-ranking">
        <Header title="순위" back={false} />
        <Segments options={SCOPE_OPTIONS} value={scopeLabel} onChange={setScopeLabel} />
        <Segments options={METRIC_OPTIONS} value={metricLabel} onChange={setMetricLabel} />
        <Card tone="dark">
          <T size={11} color="white">{metricLabel} · {scopeLabel === '전체' ? '전체 10,620명' : scopeLabel === '친구' ? '친구 3명' : `${region} 328명`}</T>
          <T size={44} weight="black" color="white">{scopeLabel === '전체' ? '1,284' : scopeLabel === '친구' ? '2' : '32'}위</T>
          <T size={11} color="white">시연용 순위 데이터예요.</T>
          <Button tone="white" onPress={() => router.push('/run')}>순위 올리러 달리기</Button>
        </Card>
        <Section title={metricLabel === '5km 기록' ? '5km 리더보드' : '월간 거리 리더보드'} />
        <Card>
          {rows.map((item, index) => (
            <React.Fragment key={item.rank}>
              {scopeLabel === '전체' && index === 3 && <T color={colors.muted}>···</T>}
              <Runner
                rank={scopeLabel === '전체' ? item.rank : String(index + 1)}
                name={item.me ? name : item.name}
                subtitle={item.me ? '내 기록' : item.location}
                value={metricLabel === '5km 기록' ? (item.me && saved ? '27:20' : item.record) : `${[128.4, 112.6, 96.2, 84.1, 82.6, 80.2][demoLeaderboard.indexOf(item)]}km`}
                me={item.me}
                onPress={item.me ? undefined : () => router.push('/duel')}
              />
            </React.Fragment>
          ))}
        </Card>
      </Screen>
    );
  }

  const me = entries.find(entry => entry.isMe);
  const totalCount = entries[0]?.totalCount ?? entries.length;
  const percentile = me && totalCount > 0 ? Math.max(1, Math.round((me.rank / totalCount) * 100)) : null;
  const scopeCaption =
    scopeLabel === '전체'
      ? `전체 ${totalCount.toLocaleString()}명`
      : scopeLabel === '친구'
        ? `친구 ${totalCount.toLocaleString()}명`
        : `${region} ${totalCount.toLocaleString()}명`;

  return (
    <Screen testID="screen-ranking">
      <Header title="순위" back={false} />
      <Segments options={SCOPE_OPTIONS} value={scopeLabel} onChange={setScopeLabel} />
      <Segments options={METRIC_OPTIONS} value={metricLabel} onChange={setMetricLabel} />
      <Card tone="dark">
        <T size={11} color="white">{metricLabel} · {scopeCaption}</T>
        <T size={44} weight="black" color="white">
          {loading ? '···' : me ? `${me.rank.toLocaleString()}위` : '기록 없음'}
        </T>
        <T size={11} color="white">
          {error
            ? error
            : me && percentile !== null
              ? `상위 ${percentile}% · ${metricLabel === '5km 기록' ? formatDuration(me.recordSec * 1000) : `${formatKm(me.distanceM ?? 0)}km`}`
              : metricLabel === '5km 기록'
                ? '5km를 완주하면 리더보드에 등록돼요.'
                : '이번 달 첫 달리기를 기록해 보세요.'}
        </T>
        <Button tone="white" onPress={() => router.push('/run')}>순위 올리러 달리기</Button>
      </Card>
      <Section title={metricLabel === '5km 기록' ? '5km 리더보드' : '월간 거리 리더보드'} action="새로고침" onPress={loadLeaderboard} />
      <Card>
        {loading && entries.length === 0 ? (
          <T size={12} color={colors.muted}>순위를 불러오는 중이에요.</T>
        ) : entries.length === 0 ? (
          <T size={12} color={colors.muted}>
            {scopeLabel === '친구'
              ? '아직 등록된 친구 기록이 없어요.'
              : '아직 등록된 기록이 없어요. 첫 기록의 주인공이 되어 보세요!'}
          </T>
        ) : (
          entries.map((item, index) => (
            <React.Fragment key={item.userId ?? `${item.rank}-${index}`}>
              {index > 0 && item.rank > entries[index - 1].rank + 1 && <T color={colors.muted}>···</T>}
              <Runner
                rank={item.rank.toLocaleString()}
                name={item.isMe ? name : item.nickname}
                subtitle={item.isMe ? `${region} · 내 기록` : item.location}
                value={metricLabel === '5km 기록' ? formatDuration(item.recordSec * 1000) : `${formatKm(item.distanceM ?? 0)}km`}
                me={item.isMe}
                onPress={item.isMe ? undefined : () => router.push('/duel')}
              />
            </React.Fragment>
          ))
        )}
      </Card>
      <Button tone="soft" onPress={() => router.push('/duel')}>친구와 1:1 대결 보기</Button>
    </Screen>
  );
}
