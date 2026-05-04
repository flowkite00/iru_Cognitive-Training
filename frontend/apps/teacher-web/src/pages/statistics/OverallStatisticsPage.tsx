import {
  faArrowLeft,
  faBookOpen,
  faBrain,
  faCommentDots,
  faPuzzlePiece,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

import { Button, Calendar, Card } from '../../shared/ui';
import './OverallStatisticsPage.css';

const childName = '김민준';

const areaTabs = [
  { color: '#F59E0B', id: 'attention', icon: faBrain, label: '주의력' },
  { color: '#3B82F6', id: 'memory', icon: faBookOpen, label: '기억력' },
  { color: '#10B981', id: 'language', icon: faCommentDots, label: '언어' },
  { color: '#7C3AED', id: 'problem-solving', icon: faPuzzlePiece, label: '문제해결' },
];

const achievementItems = [
  { label: '이번 주 학습', progress: 80, value: '4/5일' },
  { label: '정답률', progress: 92, value: '92%' },
];

export function OverallStatisticsPage() {
  const [activeArea, setActiveArea] = useState('problem-solving');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();

    return new Date(today.getFullYear(), today.getMonth(), 6);
  });
  const learnedDates = useMemo(
    () =>
      [
        { color: '#F59E0B', date: 4 },
        { color: '#10B981', date: 5 },
        { color: '#3B82F6', date: 11 },
        { color: '#7C3AED', date: 12 },
        { color: '#F59E0B', date: 18 },
        { color: '#7C3AED', date: 28 },
      ].map((mark) => ({
        color: mark.color,
        date: new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), mark.date),
      })),
    [calendarMonth],
  );
  const activeAreaIndex = Math.max(
    areaTabs.findIndex((area) => area.id === activeArea),
    0,
  );
  const activeAreaMeta = areaTabs[activeAreaIndex];

  return (
    <main className="overall-page">
      <section className="overall-dashboard" aria-labelledby="dashboard-title">
        <header className="dashboard-header">
          <div className="dashboard-title-group">
            <span className="dashboard-eyebrow">아동 대시보드</span>
            <h1 id="dashboard-title">
              <span>{childName}</span> 아동의 학습 현황
            </h1>
          </div>
          <Button className="dashboard-back-button" onClick={() => window.history.back()} variant="ghost">
            <FontAwesomeIcon aria-hidden="true" icon={faArrowLeft} />
            돌아가기
          </Button>
        </header>

        <div className="dashboard-content">
          <Card aria-labelledby="model-title" className="model-card">
            <div className="card-heading">
              <h2 id="model-title">오각형 모형</h2>
            </div>

            <div className="pentagon-stage" aria-label="아동 영역별 점수 오각형 모형">
              <svg className="pentagon-chart" viewBox="0 0 280 260" role="img" aria-labelledby="pentagon-title">
                <title id="pentagon-title">오각형 모형</title>
                <defs>
                  <linearGradient id="pentagonGradient" x1="46" x2="232" y1="60" y2="220" gradientUnits="userSpaceOnUse">
                    <stop stopColor="#9f7aea" />
                    <stop offset="1" stopColor="#5b6ee1" />
                  </linearGradient>
                  <filter id="pentagonShadow" x="-20%" y="-20%" width="140%" height="150%">
                    <feDropShadow dx="0" dy="12" floodColor="#6d5dfc" floodOpacity="0.24" stdDeviation="12" />
                  </filter>
                </defs>
                <polygon className="pentagon-shape" points="140,36 230,102 196,210 84,210 50,102" />
                <text x="140" y="127" textAnchor="middle">
                  <tspan x="140" dy="0">
                    오각형
                  </tspan>
                  <tspan x="140" dy="30">
                    모형
                  </tspan>
                </text>
              </svg>
              <p className="pentagon-meta">5개의 꼭짓점 · 5개의 변</p>
            </div>

            <div
              className="achievement-panel"
              style={{ '--metric-color': activeAreaMeta.color } as CSSProperties}
            >
              {achievementItems.map((item) => (
                <div className="achievement-row" key={item.label}>
                  <span className="achievement-label">{item.label}</span>
                  <span className="achievement-track" aria-hidden="true">
                    <span className="achievement-fill" style={{ width: `${item.progress}%` }} />
                  </span>
                  <strong>{item.value}</strong>
                </div>
              ))}
              <div className="achievement-streak">
                <span aria-hidden="true" className="achievement-streak__flame">
                  🔥
                </span>
                <strong>7일</strong>
                <span>연속 학습</span>
              </div>
            </div>
          </Card>

          <Card aria-labelledby="calendar-title" className="calendar-card">
            <div className="card-heading">
              <h2 id="calendar-title">학습 캘린더</h2>
            </div>

            <Calendar
              markedDates={learnedDates}
              month={calendarMonth}
              onMonthChange={setCalendarMonth}
              onSelect={setSelectedDate}
              selected={selectedDate}
            />
          </Card>
        </div>

        <nav
          className="area-section"
          aria-label="영역별 누적 통계 이동"
          style={
            {
              '--active-color': activeAreaMeta.color,
              '--active-index': activeAreaIndex,
            } as CSSProperties
          }
        >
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
