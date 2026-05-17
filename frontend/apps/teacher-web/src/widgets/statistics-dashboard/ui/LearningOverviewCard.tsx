import { useMemo } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from 'recharts';

import {
  clampRadarScore,
  radarMaxScore,
  type LearningRadarDatum,
} from '@/entities/statistics';
import { Typography } from '@/shared/ui';
import { Card, CardContent } from '@/shared/ui/primitives/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/shared/ui/primitives/chart';

import './LearningOverviewCard.css';

const learningChartConfig = {
  score: {
    color: 'var(--chart-1)',
    label: '점수',
  },
} satisfies ChartConfig;

type LearningOverviewCardProps = {
  data: LearningRadarDatum[];
};

export function LearningOverviewCard({ data }: LearningOverviewCardProps) {
  const chartData = useMemo(
    () => data.map((item) => ({ ...item, score: clampRadarScore(item.score) })),
    [data],
  );

  return (
    <Card aria-label="영역별 레이더 차트" className="model-card learning-overview-card">
      <CardContent className="learning-overview-content">
        <div className="learning-overview-viewport">
          <div className="learning-overview-track">
            <section className="learning-overview-panel learning-overview-panel--radar">
              {chartData.length === 0 ? (
                <Typography as="div" className="radar-empty" variant="muted">
                  표시할 학습 데이터가 없습니다.
                </Typography>
              ) : (
                <ChartContainer config={learningChartConfig} className="radar-chart-shell mx-auto">
                  <RadarChart
                    data={chartData}
                    margin={{ bottom: 10, left: 16, right: 16, top: 10 }}
                    outerRadius="88%"
                  >
                    <ChartTooltip content={<ChartTooltipContent />} cursor={false} />
                    <PolarAngleAxis
                      dataKey="area"
                      tick={{ fill: 'var(--text)', fontSize: 13, fontWeight: 700 }}
                      tickLine={false}
                    />
                    <PolarGrid
                      gridType="polygon"
                      radialLines
                      stroke="var(--chart-grid)"
                      strokeWidth={0.9}
                    />
                    <PolarRadiusAxis
                      angle={90}
                      axisLine={false}
                      domain={[0, radarMaxScore]}
                      tick={false}
                    />
                    <Radar
                      dataKey="score"
                      fill="var(--color-score)"
                      fillOpacity={0.48}
                      stroke="var(--color-score)"
                      strokeWidth={1.4}
                    />
                  </RadarChart>
                </ChartContainer>
              )}
            </section>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
