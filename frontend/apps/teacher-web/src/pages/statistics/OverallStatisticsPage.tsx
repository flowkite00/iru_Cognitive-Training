import {
  faBookOpen,
  faBrain,
  faCommentDots,
  faPuzzlePiece,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
} from 'recharts';

import { Button, Calendar, Card } from '../../shared/ui';
import './OverallStatisticsPage.css';

const childName = '김민준';
const flexPrimary = '#111111';
const flexAccent = '#F5C842';

const areaTabs = [
  { color: flexPrimary, id: 'attention', icon: faBrain, label: '주의력' },
  { color: flexPrimary, id: 'memory', icon: faBookOpen, label: '기억력' },
  { color: flexPrimary, id: 'language', icon: faCommentDots, label: '언어' },
  { color: flexPrimary, id: 'problem-solving', icon: faPuzzlePiece, label: '문제해결' },
];

const radarMaxScore = 100;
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
    return <div className="radar-empty">표시할 학습 데이터가 없습니다.</div>;
  }

  return (
    <div className="radar-chart-shell">
      <ResponsiveContainer height="100%" minHeight={1} minWidth={1} width="100%">
        <RadarChart data={chartData} margin={{ bottom: 34, left: 56, right: 56, top: 34 }}>
          <PolarGrid gridType="polygon" radialLines stroke="#E0E0E0" strokeWidth={0.8} />
          <PolarAngleAxis
            dataKey="area"
            tick={{ fill: '#555555', fontSize: 13, fontWeight: 600 }}
            tickLine={false}
          />
          <PolarRadiusAxis angle={90} axisLine={false} domain={[0, radarMaxScore]} tick={false} />
          <Tooltip
            contentStyle={{
              background: '#ffffff',
              border: '1px solid var(--border)',
              borderRadius: 8,
              boxShadow: 'none',
            }}
            cursor={false}
            formatter={(value) => [`${value}점`, '점수']}
            itemStyle={{ color: '#111111', fontWeight: 700 }}
            labelStyle={{ color: '#555555', fontWeight: 600 }}
          />
          <Radar
            dataKey="score"
            dot={{ r: 4, fill: '#111111', strokeWidth: 0 }}
            fill="#111111"
            fillOpacity={0.06}
            isAnimationActive={false}
            name="점수"
            stroke="#111111"
            strokeWidth={1.5}
          />
        </RadarChart>
      </ResponsiveContainer>
    </div>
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
            <h1 id="dashboard-title">
              <span className="dashboard-child-name">{childName}</span> 아동의 학습 현황
            </h1>
          </div>
        </header>

        <div className="dashboard-content">
          <Card aria-label="영역별 레이더 차트" className="model-card">
            <div className="radar-stage" aria-label="아동 영역별 학습 레이더 차트">
              <LearningRadarChart data={learningRadarData} />
            </div>
          </Card>

          <Card aria-label="학습 캘린더" className="calendar-card">
            <Calendar
              markedDates={learnedDates}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              onSelect={setSelectedDate}
              selected={selectedDate}
            />
          </Card>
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
              <span>{area.label}</span>
            </Button>
          ))}
        </nav>
      </section>
    </main>
  );
}
