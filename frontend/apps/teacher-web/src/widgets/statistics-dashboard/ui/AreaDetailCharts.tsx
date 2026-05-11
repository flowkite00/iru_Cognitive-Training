import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';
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
  areaDetailMeta,
  areaGameFilters,
  buildAreaDetailData,
  buildAreaRobustSummary,
  getAreaDifficultyTransitions,
  getAreaGameFilterLabel,
  type AreaDetailDatum,
  type AreaGameFilterId,
  type AreaId,
} from '@/entities/statistics';
import { Button } from '@/shared/ui';
import { Typography } from '@/shared/ui';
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
    label: '정오답률',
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

const difficultyTransitionStrokeByLevel = {
  2: '#d2aa55',
  3: 'rgb(25 25 25 / 0.38)',
  4: 'rgb(25 25 25 / 0.46)',
  5: 'rgb(25 25 25 / 0.54)',
} as const;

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

type AreaDetailChartsProps = {
  areaId: AreaId;
  onBack: () => void;
};

export function AreaDetailCharts({ areaId, onBack }: AreaDetailChartsProps) {
  const [activeGame, setActiveGame] = useState<AreaGameFilterId>('all');
  const areaMeta = areaDetailMeta[areaId];
  const chartData = useMemo(() => buildAreaDetailData(areaId, activeGame), [activeGame, areaId]);
  const difficultyTransitions = useMemo(
    () => getAreaDifficultyTransitions(areaId, activeGame),
    [activeGame, areaId],
  );
  const robustSummary = useMemo(() => buildAreaRobustSummary(chartData), [chartData]);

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
              {getAreaGameFilterLabel(areaId, filter.id)}
            </Button>
          ))}
        </div>

        <Button className="area-detail__back-button" onClick={onBack} variant="outline">
          <ArrowLeft aria-hidden="true" />
          back
        </Button>
      </header>

      <Typography as="p" className="area-detail__summary" variant="muted">
        {areaMeta.summary}
      </Typography>

      <div className="area-detail__charts">
        <Card
          className="area-chart-card area-chart-card--wide area-chart-card--combined"
          aria-label="정오답률과 집중도 통합 추이"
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

            <ChartContainer config={areaDetailChartConfig} className="area-line-chart">
              <LineChart data={chartData} margin={{ bottom: 8, left: 8, right: 30, top: 18 }}>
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
                {robustSummary.concentrationOutlier ? (
                  <ReferenceDot
                    fill="var(--surface)"
                    r={5}
                    stroke="var(--color-warning)"
                    strokeWidth={2.5}
                    x={robustSummary.concentrationOutlier.round}
                    y={robustSummary.concentrationOutlier.concentration ?? 0}
                  />
                ) : null}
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
              <ChartContainer config={areaDetailChartConfig} className="area-response-chart area-response-chart--stacked">
                <AreaChart data={chartData} margin={{ bottom: 4, left: 4, right: 16, top: 8 }}>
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
                </AreaChart>
              </ChartContainer>
            </section>
          </CardContent>
        </Card>
      </div>
    </section>
  );
}
