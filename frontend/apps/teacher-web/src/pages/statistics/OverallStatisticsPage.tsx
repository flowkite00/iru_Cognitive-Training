import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

import {
  faBookOpen,
  faBrain,
  faCommentDots,
  faPuzzlePiece,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from 'recharts';

import {
  Card,
  CardContent,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';

import {
  Button,
  Calendar,
  Card as AppCard,
  Typography,
} from '../../shared/ui';
import './OverallStatisticsPage.css';

const childName = '김민준';
const flexPrimary = 'var(--primary)';
const flexAccent = 'var(--accent)';

const areaTabs = [
  { color: flexPrimary, id: 'attention', icon: faBrain, label: '주의력' },
  { color: flexPrimary, id: 'memory', icon: faBookOpen, label: '기억력' },
  { color: flexPrimary, id: 'language', icon: faCommentDots, label: '언어' },
  { color: flexPrimary, id: 'problem-solving', icon: faPuzzlePiece, label: '문제해결' },
];

const radarMaxScore = 100;
const learningChartConfig = {
  score: {
    color: 'var(--chart-1)',
    label: '점수',
  },
} satisfies ChartConfig;
const learningRadarData: LearningRadarDatum[] = [
  { area: '주의력', score: 82 },
  { area: '기억력', score: 76 },
  { area: '언어', score: 88 },
  { area: '문제해결', score: 92 },
  { area: '시각추론', score: 70 },
];

type LearningRadarDatum = {
  area: string;
  score: number;
};

function clampRadarScore(score: number) {
  return Math.min(Math.max(score, 0), radarMaxScore);
}

function LearningRadarChart({ data }: { data: LearningRadarDatum[] }) {
  const chartData = useMemo(
    () => data.map((item) => ({ ...item, score: clampRadarScore(item.score) })),
    [data],
  );

  if (chartData.length === 0) {
    return (
      <Typography as="div" className="radar-empty" variant="muted">
        표시할 학습 데이터가 없습니다.
      </Typography>
    );
  }

  return (
    <Card className="model-card" aria-label="영역별 레이더 차트">
      <CardContent className="p-6">
        <ChartContainer config={learningChartConfig} className="radar-chart-shell mx-auto">
          <RadarChart data={chartData} margin={{ bottom: 26, left: 42, right: 42, top: 26 }}>
            <ChartTooltip
              content={<ChartTooltipContent formatter={(value) => [`${value}점`, '점수']} />}
              cursor={false}
            />
            <PolarAngleAxis
              dataKey="area"
              tick={{ fill: 'var(--text)', fontSize: 13, fontWeight: 700 }}
              tickLine={false}
            />
            <PolarGrid gridType="polygon" radialLines stroke="var(--chart-grid)" strokeWidth={0.9} />
            <PolarRadiusAxis angle={90} axisLine={false} domain={[0, radarMaxScore]} tick={false} />
            <Radar
              dataKey="score"
              fill="var(--color-score)"
              fillOpacity={0.48}
              stroke="var(--color-score)"
              strokeWidth={1.4}
            />
          </RadarChart>
        </ChartContainer>
      </CardContent>
    </Card>
  );
}

export function OverallStatisticsPage() {
  const [activeArea, setActiveArea] = useState('problem-solving');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();

    return new Date(today.getFullYear(), today.getMonth(), 6);
  });
  const learnedDates = useMemo(
    () =>
      [4, 5, 11, 12, 18, 28].map((date) => ({
        color: flexAccent,
        date: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), date),
      })),
    [calendarMonth],
  );
  return (
    <main className="overall-page">
      <section className="overall-dashboard" aria-labelledby="dashboard-title">
        <header className="dashboard-header">
          <div className="dashboard-title-group">
            <Typography as="h1" className="dashboard-title" id="dashboard-title" variant="h1">
              <span className="dashboard-child-name">{childName}</span> 아동의 학습 현황
            </Typography>
          </div>
        </header>

        <div className="dashboard-content">
          <LearningRadarChart data={learningRadarData} />

          <AppCard aria-label="학습 캘린더" className="calendar-card">
            <Calendar
              markedDates={learnedDates}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              onSelect={setSelectedDate}
              selected={selectedDate}
            />
          </AppCard>
        </div>

        <nav className="area-section" aria-label="영역별 누적 통계 이동">
          {areaTabs.map((area) => (
            <Button
              aria-pressed={activeArea === area.id}
              className="area-button"
              key={area.id}
              onClick={() => setActiveArea(area.id)}
              size="lg"
              style={{ '--area-color': area.color } as CSSProperties}
              variant={activeArea === area.id ? 'default' : 'outline'}
            >
              <FontAwesomeIcon aria-hidden="true" className="area-button__icon" icon={area.icon} />
              <Typography as="span" className="area-button__label" variant="small">
                {area.label}
              </Typography>
            </Button>
          ))}
        </nav>
      </section>
    </main>
  );
}
