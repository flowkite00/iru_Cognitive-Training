import { useEffect, useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
} from 'recharts';

import {
  getDomainGameStatistics,
  type DomainGame,
  type DomainGameStatisticsResponse,
} from '../api';

import {
  areaDetailMeta,
  areaGameFilters,
  buildAreaRobustSummary,
  getAreaDifficultyTransitions,
  getAreaGameFilterLabel,
  type AreaDetailDatum,
  type AreaGameFilterId,
  type AreaId,
} from '@/entities/statistics';
import { Typography } from '@/shared/ui';
import { Button } from '@/shared/ui';
import { Card, CardContent } from '@/shared/ui/primitives/card';
import {
  ChartContainer,
  ChartTooltip,
  type ChartConfig,
} from '@/shared/ui/primitives/chart';

import './AreaDetailCharts.css';

const areaDetailChartConfig = {
  accuracy: {
    color: '#6675dd',
    label: '정답률',
  },
  concentration: {
    color: '#55783e',
    label: '집중도',
  },
  reactionTime: {
    color: '#d2aa55',
    label: '반응 속도',
  },
  gameAverage: {
    color: '#191919',
    label: '평균 성과',
  },
  robustRange: {
    color: '#efe4cf',
    label: '집중 이탈 기준',
  },
  warning: {
    color: '#c9983f',
    label: '이상 구간',
  },
} satisfies ChartConfig;

const domainIdByAreaId: Record<AreaId, number> = {
  attention: 1,
  memory: 2,
  language: 3,
  'problem-solving': 4,
};

const difficultyTransitionStrokeByLevel = {
  2: '#d2aa55',
  3: 'rgb(25 25 25 / 0.38)',
  4: 'rgb(25 25 25 / 0.46)',
  5: 'rgb(25 25 25 / 0.54)',
} as const;

const emptyChartData = Array.from({ length: 6 }, (_, index) => ({
  accuracy: 0,
  awayCount: 0,
  concentration: 0,
  focusDropCount: 0,
  questionCount: 0,
  reactionTime: 0,
  round: String(index + 1),
  tooFastResponseCount: 0,
})) satisfies AreaDetailDatum[];

type AreaRoundTooltipProps = {
  active?: boolean;
  label?: string | number;
  payload?: Array<{
    color?: string;
    dataKey?: string | number;
    payload?: AreaDetailDatum;
    value?: string | number | Array<string | number>;
  }>;
};

function AreaRoundTooltip({ active, label, payload }: AreaRoundTooltipProps) {
  const datum = payload?.[0]?.payload;

  if (!active || !datum) {
    return null;
  }

  return (
    <div className="area-round-tooltip">
      <div className="area-round-tooltip__title">{label}회</div>
      <div className="area-round-tooltip__rows">
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--accuracy" />
          <span>정답률</span>
          <strong>{datum.accuracy}%</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--concentration" />
          <span>평균 집중도</span>
          <strong>{datum.concentration}점</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--reaction" />
          <span>평균 반응</span>
          <strong>{datum.reactionTime}ms</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--warning" />
          <span>200ms 이하</span>
          <strong>{datum.tooFastResponseCount}회</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--warning" />
          <span>Away</span>
          <strong>{datum.awayCount}회</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--warning" />
          <span>집중 이탈</span>
          <strong>{datum.focusDropCount}회</strong>
        </div>
      </div>
    </div>
  );
}

function toNumberMetric(value: number | null | undefined) {
  return Math.round(value ?? 0);
}

function toAreaDetailData(statistics: DomainGameStatisticsResponse): AreaDetailDatum[] {
  return statistics.rounds.map((round) => ({
    accuracy: toNumberMetric(round.accuracyPercent),
    awayCount: toNumberMetric(round.awayCount),
    concentration: toNumberMetric(round.avgFocusScore),
    focusDropCount: toNumberMetric(round.focusLapseCount),
    questionCount: 0,
    reactionTime: toNumberMetric(round.avgReactionMs),
    round: String(round.roundNo),
    tooFastResponseCount: toNumberMetric(round.fast200MsCount),
  }));
}

function getSelectedGameId(activeGame: AreaGameFilterId, games: DomainGame[]) {
  if (activeGame === 'all') {
    return undefined;
  }

  const gameIndex = Number(activeGame.replace('game-', '')) - 1;

  return games[gameIndex]?.gameId;
}

function hasSameGames(previousGames: DomainGame[], nextGames: DomainGame[]) {
  if (previousGames.length !== nextGames.length) {
    return false;
  }

  return previousGames.every((game, index) => game.gameId === nextGames[index]?.gameId);
}

type AreaDetailChartsProps = {
  areaId: AreaId;
  childId: number | null;
};

export function AreaDetailCharts({ areaId, childId }: AreaDetailChartsProps) {
  const [activeGame, setActiveGame] = useState<AreaGameFilterId>('all');
  const [availableGames, setAvailableGames] = useState<DomainGame[]>([]);
  const [statistics, setStatistics] = useState<DomainGameStatisticsResponse | null>(null);
  const [statisticsError, setStatisticsError] = useState('');
  const [isStatisticsLoading, setIsStatisticsLoading] = useState(false);
  const areaMeta = areaDetailMeta[areaId];
  const domainId = domainIdByAreaId[areaId];
  const currentStatistics =
    statistics?.childId === childId && statistics.domainId === domainId ? statistics : null;
  const displayedGames = useMemo(
    () => (currentStatistics ? availableGames : []),
    [availableGames, currentStatistics],
  );
  const selectedGameId = getSelectedGameId(activeGame, displayedGames);
  const chartData = useMemo(
    () =>
      !isStatisticsLoading && currentStatistics && currentStatistics.rounds.length > 0
        ? toAreaDetailData(currentStatistics)
        : [],
    [currentStatistics, isStatisticsLoading],
  );
  const difficultyTransitions = useMemo(
    () => (chartData.length > 0 ? getAreaDifficultyTransitions(areaId, activeGame) : []),
    [activeGame, areaId, chartData.length],
  );
  const robustSummary = useMemo(() => buildAreaRobustSummary(chartData), [chartData]);
  const hasChartData = chartData.length > 0;
  const visibleChartData = hasChartData ? chartData : emptyChartData;
  const gameFilterLabelById = useMemo(
    () =>
      areaGameFilters.reduce<Record<AreaGameFilterId, string>>((labels, filter) => {
        if (filter.id === 'all') {
          labels[filter.id] = '전체';

          return labels;
        }

        const gameIndex = Number(filter.id.replace('game-', '')) - 1;
        labels[filter.id] =
          displayedGames[gameIndex]?.gameName ?? getAreaGameFilterLabel(areaId, filter.id);

        return labels;
      }, {} as Record<AreaGameFilterId, string>),
    [areaId, displayedGames],
  );

  useEffect(() => {
    if (childId === null) {
      setStatistics(null);
      setAvailableGames([]);
      setStatisticsError('');
      setIsStatisticsLoading(false);
      return;
    }

    let isCurrentRequest = true;

    setIsStatisticsLoading(true);
    getDomainGameStatistics(childId, domainId, selectedGameId)
      .then((response) => {
        if (!isCurrentRequest) {
          return;
        }

        setStatistics(response);
        setStatisticsError('');
        setAvailableGames((currentGames) =>
          hasSameGames(currentGames, response.games) ? currentGames : response.games,
        );
      })
      .catch((error: unknown) => {
        if (!isCurrentRequest) {
          return;
        }

        console.error('Failed to load domain game statistics', error);
        setStatistics(null);
        setStatisticsError('누적 데이터를 불러오지 못해 임시 그래프를 표시하고 있습니다.');
      })
      .finally(() => {
        if (isCurrentRequest) {
          setIsStatisticsLoading(false);
        }
      });

    return () => {
      isCurrentRequest = false;
    };
  }, [childId, domainId, selectedGameId]);

  return (
    <section className="area-detail" aria-labelledby="area-detail-title">
      <header className="area-detail__toolbar">
        <div className="area-detail__title-pill" id="area-detail-title">
          {areaMeta.label}
        </div>

        <div className="area-detail__filters" aria-label={`${areaMeta.label} 게임 필터`}>
          {areaGameFilters.map((filter) => (
            <Button
              aria-pressed={activeGame === filter.id}
              className="area-detail__filter-button"
              key={filter.id}
              onClick={() => setActiveGame(filter.id)}
              variant={activeGame === filter.id ? 'default' : 'outline'}
            >
              {gameFilterLabelById[filter.id]}
            </Button>
          ))}
        </div>
      </header>

      <Typography as="p" className="area-detail__summary" variant="muted">
        {areaMeta.summary}
      </Typography>
      {statisticsError ? (
        <Typography as="p" className="area-detail__summary" variant="muted">
          {statisticsError}
        </Typography>
      ) : null}

      <div className="area-detail__charts">
        <Card
          className="area-chart-card area-chart-card--wide area-chart-card--combined"
          aria-label="정답률과 집중도 통합 추이"
        >
          <CardContent className="area-chart-card__content">
            <div className="area-chart-card__top">
              <div className="area-chart-card__legend" aria-hidden="true">
                <span>
                  <i className="area-chart-card__legend-dot area-chart-card__legend-dot--accuracy" />
                  회차 평균 정답률
                </span>
                <span>
                  <i className="area-chart-card__legend-dot area-chart-card__legend-dot--concentration" />
                  집중도
                </span>
                <span>
                  <i className="area-chart-card__legend-dot area-chart-card__legend-dot--reaction" />
                  반응 속도
                </span>
              </div>

              <div className="area-metric-strip" aria-label={`${areaMeta.label} 최근 지표`}>
                <span>
                  <small>최근 정답률</small>
                  <strong>{robustSummary.accuracyRate}%</strong>
                </span>
                <span>
                  <small>최근 평균 집중도</small>
                  <strong>{robustSummary.meanConcentration}점</strong>
                </span>
                <span>
                  <small>최근 평균 반응</small>
                  <strong>{robustSummary.meanReactionTime}ms</strong>
                </span>
                <span>
                  <small>누적 회차</small>
                  <strong>{robustSummary.roundCount}회</strong>
                </span>
              </div>
            </div>


            <ChartContainer
              config={areaDetailChartConfig}
              className="area-line-chart"
            >
              <LineChart data={visibleChartData} margin={{ bottom: 8, left: 8, right: 30, top: 18 }}>
                <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" vertical={false} />
                <XAxis
                  axisLine={false}
                  dataKey="round"
                  padding={{ left: 8, right: 18 }}
                  tick={{ fill: 'var(--muted)', fontSize: 12, fontWeight: 700 }}
                  tickLine={false}
                />
                <YAxis
                  axisLine={false}
                  domain={[0, 100]}
                  tick={{ fill: 'var(--muted)', fontSize: 12, fontWeight: 700 }}
                  tickLine={false}
                  width={34}
                />
                <ChartTooltip
                  content={<AreaRoundTooltip />}
                  cursor={{ stroke: 'var(--border-strong)', strokeDasharray: '4 4' }}
                />
                <ReferenceLine
                  stroke="rgb(25 25 25 / 0.18)"
                  strokeDasharray="5 5"
                  y={65}
                />
                {difficultyTransitions.map((transition) => (
                  <ReferenceLine
                    ifOverflow="visible"
                    key={`score-transition-${transition.round}`}
                    label={{
                      fill: 'var(--muted)',
                      fontSize: 11,
                      fontWeight: 800,
                      position: 'top',
                      value: `${transition.level}단계`,
                    }}
                    stroke={difficultyTransitionStrokeByLevel[transition.level]}
                    strokeDasharray="2 6"
                    strokeOpacity={1}
                    strokeWidth={1.2}
                    x={transition.round}
                  />
                ))}
                {hasChartData && robustSummary.concentrationOutlier ? (
                  <ReferenceDot
                    fill="var(--surface)"
                    r={5}
                    stroke="var(--color-warning)"
                    strokeWidth={2.5}
                    x={robustSummary.concentrationOutlier.round}
                    y={robustSummary.concentrationOutlier.concentration ?? 0}
                  />
                ) : null}
                {hasChartData ? (
                  <>
                    <Line
                      dataKey="accuracy"
                      dot={{ r: 3 }}
                      stroke="var(--color-accuracy)"
                      strokeWidth={2.4}
                      type="monotone"
                    />
                    <Line
                      dataKey="concentration"
                      dot={{ r: 3 }}
                      stroke="var(--color-concentration)"
                      strokeWidth={2.4}
                      type="monotone"
                    />
                  </>
                ) : null}
              </LineChart>
            </ChartContainer>

            <section
              className="area-response-section"
              aria-label="반응 속도 추이"
            >
              <div className="area-response-section__header">
                <Typography as="h2" className="area-response-section__title" variant="h2">
                  반응속도 추이
                </Typography>
                <div className="area-response-section__chips" aria-label="반응속도 요약">
                  <span>최근 {robustSummary.meanReactionTime}ms</span>
                  <span>안정 추이</span>
                  <span>200ms 이하 {robustSummary.tooFastResponseCount}회</span>
                </div>
              </div>
              <ChartContainer
                config={areaDetailChartConfig}
                className="area-response-chart area-response-chart--stacked"
              >
                <AreaChart data={visibleChartData} margin={{ bottom: 4, left: 4, right: 16, top: 8 }}>
                  <defs>
                    <linearGradient id="reactionTimeFill" x1="0" x2="0" y1="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-reactionTime)" stopOpacity={0.16} />
                      <stop offset="95%" stopColor="var(--color-reactionTime)" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid stroke="var(--chart-grid)" strokeDasharray="3 3" strokeOpacity={0.42} vertical={false} />
                  <XAxis
                    axisLine={false}
                    dataKey="round"
                    interval={2}
                    padding={{ left: 8, right: 18 }}
                    tick={{ fill: 'var(--muted)', fontSize: 11, fontWeight: 700 }}
                    tickLine={false}
                  />
                  <YAxis
                    axisLine={false}
                    domain={[0, 1000]}
                    ticks={[0, 500, 1000]}
                    tick={{ fill: 'var(--muted)', fontSize: 11, fontWeight: 700 }}
                    tickLine={false}
                    width={38}
                  />
                  {hasChartData ? (
                    <>
                      <ReferenceLine
                        stroke="var(--text-h)"
                        strokeDasharray="4 4"
                        strokeOpacity={0.32}
                        strokeWidth={1}
                        y={robustSummary.meanReactionTime}
                      />
                      <Area
                        activeDot={false}
                        dataKey="reactionTime"
                        fill="url(#reactionTimeFill)"
                        stroke="var(--color-reactionTime)"
                        strokeOpacity={0.86}
                        strokeWidth={1.8}
                        type="monotone"
                      />
                    </>
                  ) : null}
                </AreaChart>
              </ChartContainer>
            </section>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
