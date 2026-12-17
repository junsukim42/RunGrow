import React, { useCallback, useMemo, useState } from 'react';
import { router, useFocusEffect } from 'expo-router';
import { Button, Card, Header, Runner, Screen, Section, Segments, T } from '../ui';
import { colors } from '../theme';
import { useApp } from '../state';
import { services } from '../core/services';
import type { LeaderboardEntry, LeaderboardMetric, LeaderboardScope } from '../core/contracts/social';
import { formatDuration, formatKm } from '../core/run/geo';
import { useLocalRuns } from '../hooks/useMyRecords';
import { findBests, summarizePeriod } from '../core/run/stats';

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
  const { name, region } = useApp();
  const [serverEntries, setEntries] = useState<LeaderboardEntry[]>([]);
  const localRuns = useLocalRuns();
  // 서버(Supabase)에 연결되지 않았으면 이 기기에 저장한 내 실제 기록만 순위에 올린다.
  // 다른 러너·친구·동네 기록은 서버가 있어야 생기므로 비어 있다.
  const localEntries = useMemo<LeaderboardEntry[]>(() => {
    if (scopeLabel !== '전체') return [];
    const me = { rank: 1, nickname: name, location: region, isMe: true, totalCount: 1 };
    if (metricLabel === '5km 기록') {
      const best = findBests(localRuns).km5;
      return best ? [{ ...me, recordSec: best.sec }] : [];
    }
    const month = summarizePeriod(localRuns, '월');
    return month.distanceM > 0 ? [{ ...me, recordSec: month.movingSec, distanceM: month.distanceM }] : [];
  }, [localRuns, scopeLabel, metricLabel, name, region]);
  const entries = services.social.isReal ? serverEntries : localEntries;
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
          {!services.social.isReal && scopeLabel !== '전체'
            ? '서버에 연결하면 볼 수 있어요.'
            : error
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
              : scopeLabel === '우리 동네'
                ? '아직 등록된 동네 기록이 없어요.'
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
      {!services.social.isReal && <T size={10} color={colors.muted}>서버에 연결되지 않아 이 기기에 저장한 내 기록만 보여요.</T>}
      <Button tone="soft" onPress={() => router.push('/duel')}>친구와 1:1 대결 보기</Button>
    </Screen>
  );
}
