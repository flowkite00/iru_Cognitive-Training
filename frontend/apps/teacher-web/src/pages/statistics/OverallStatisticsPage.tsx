import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

import {
  faArrowLeft,
  faBars,
  faBookOpen,
  faBrain,
  faChartLine,
  faChartPie,
  faClockRotateLeft,
  faCommentDots,
  faFloppyDisk,
  faGamepad,
  faPuzzlePiece,
  faRotateLeft,
  faUserGroup,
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
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';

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

const statisticsTabs = [
  { icon: faGamepad, id: 'next-difficulty', label: '다음 게임 난이도' },
  { icon: faChartPie, id: 'overall', label: '전체 통계' },
  { icon: faClockRotateLeft, id: 'latest-round', label: '최신 회차 통계' },
  { icon: faChartLine, id: 'cumulative', label: '누적 통계' },
] as const;

type StatisticsTabId = (typeof statisticsTabs)[number]['id'];

const difficultyLevelOptions = ['1단계', '2단계', '3단계', '4단계', '5단계'] as const;

const difficultyGameOptions = [
  {
    areaLabel: '주의력',
    defaultDifficulty: '3단계',
    defaultGame: 'GO&NO/GO',
    games: ['GO&NO/GO', '소리 나면 탭하기', '패턴 찾기'],
    id: 'attention',
  },
  {
    areaLabel: '기억력',
    defaultDifficulty: '2단계',
    defaultGame: 'N-Back',
    games: ['N-Back', '별 위치 기억하기', '숫자 기억 순방향/역방향'],
    id: 'memory',
  },
  {
    areaLabel: '언어',
    defaultDifficulty: '4단계',
    defaultGame: '어휘 맥락 이해 게임',
    games: ['어휘 맥락 이해 게임', '추론 말하기', '상황에 맞는 말하기'],
    id: 'language',
  },
  {
    areaLabel: '문제해결',
    defaultDifficulty: '4단계',
    defaultGame: '하노이탑',
    games: ['하노이탑', '레이븐의 점진적 매트릭스', '퍼즐 맞추기'],
    id: 'problem-solving',
  },
] as const;

type DifficultySettingId = (typeof difficultyGameOptions)[number]['id'];
type DifficultySettingState = Record<DifficultySettingId, { difficulty: string; game: string }>;
type DifficultySettingField = keyof DifficultySettingState[DifficultySettingId];
type TrainingDateStatus = 'center' | 'homework' | 'untrained';
type CalendarMarkVariant = 'solid' | 'ring';

type TrainingCalendarMark = {
  color: string;
  date: Date;
  label: string;
  status: TrainingDateStatus;
  variant?: CalendarMarkVariant;
};

const fullDateFormatter = new Intl.DateTimeFormat('ko-KR', {
  day: 'numeric',
  month: 'long',
  weekday: 'short',
  year: 'numeric',
});

function createDifficultySettings(): DifficultySettingState {
  return difficultyGameOptions.reduce((settings, item) => {
    settings[item.id] = {
      difficulty: item.defaultDifficulty,
      game: item.defaultGame,
    };

    return settings;
  }, {} as DifficultySettingState);
}

function isSameCalendarDay(left?: Date, right?: Date) {
  if (!left || !right) {
    return false;
  }

  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function findCalendarMark(date: Date, marks: TrainingCalendarMark[]) {
  return marks.find((mark) => isSameCalendarDay(date, mark.date));
}

function formatFullDate(date: Date) {
  return fullDateFormatter.format(date);
}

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

type NextDifficultyPlannerProps = {
  message: string;
  onChange: (
    id: DifficultySettingId,
    field: DifficultySettingField,
    value: string,
  ) => void;
  onBack: () => void;
  onReset: () => void;
  onSave: () => void;
  selectedDate: Date;
  settings: DifficultySettingState;
};

function NextDifficultyPlanner({
  message,
  onChange,
  onBack,
  onReset,
  onSave,
  selectedDate,
  settings,
}: NextDifficultyPlannerProps) {
  return (
    <Card className="model-card difficulty-planner-card" aria-label="훈련 난이도 설정">
      <CardContent className="difficulty-planner-content">
        <div className="difficulty-planner-header">
          <div className="difficulty-planner-title-group">
            <Typography as="h2" className="difficulty-planner-title" variant="h2">
              훈련 난이도 선택
            </Typography>
            <Typography as="p" variant="muted">
              {formatFullDate(selectedDate)} 미진행 훈련의 다음 게임과 난이도를 선택합니다.
            </Typography>
          </div>
          <Button
            aria-label="레이더 차트로 돌아가기"
            className="difficulty-back-button"
            onClick={onBack}
            variant="outline"
          >
            <FontAwesomeIcon aria-hidden="true" icon={faArrowLeft} />
            뒤로
          </Button>
        </div>

        <div className="difficulty-setting-grid">
          {difficultyGameOptions.map((item) => (
            <fieldset className="difficulty-setting-card" key={item.id}>
              <legend className="difficulty-setting-card__legend">{item.areaLabel}</legend>
              <label className="difficulty-field">
                <span>게임</span>
                <select
                  aria-label={`${item.areaLabel} 게임 선택`}
                  className="difficulty-select"
                  onChange={(event) => onChange(item.id, 'game', event.target.value)}
                  value={settings[item.id].game}
                >
                  {item.games.map((game) => (
                    <option key={game} value={game}>
                      {game}
                    </option>
                  ))}
                </select>
              </label>
              <label className="difficulty-field">
                <span>난이도</span>
                <select
                  aria-label={`${item.areaLabel} 난이도 선택`}
                  className="difficulty-select difficulty-select--level"
                  onChange={(event) => onChange(item.id, 'difficulty', event.target.value)}
                  value={settings[item.id].difficulty}
                >
                  {difficultyLevelOptions.map((level) => (
                    <option key={level} value={level}>
                      {level}
                    </option>
                  ))}
                </select>
              </label>
            </fieldset>
          ))}
        </div>

        <div className="difficulty-actions">
          <Typography as="p" className="difficulty-save-message" role="status" variant="muted">
            {message}
          </Typography>
          <div className="difficulty-action-buttons">
            <Button className="difficulty-action-button" onClick={onReset} variant="outline">
              <FontAwesomeIcon aria-hidden="true" icon={faRotateLeft} />
              취소
            </Button>
            <Button className="difficulty-action-button" onClick={onSave}>
              <FontAwesomeIcon aria-hidden="true" icon={faFloppyDisk} />
              저장
            </Button>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

type TrainingCalendarCardProps = {
  calendarMarks: TrainingCalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect: (date: Date) => void;
  selectedDate: Date;
};

function TrainingCalendarCard({
  calendarMarks,
  month,
  onMonthChange,
  onSelect,
  selectedDate,
}: TrainingCalendarCardProps) {
  return (
    <AppCard aria-label="학습 캘린더" className="calendar-card">
      <Calendar
        markedDates={calendarMarks}
        month={month}
        onMonthChange={onMonthChange}
        onSelect={onSelect}
        selected={selectedDate}
      />
      <div className="calendar-legend" aria-label="캘린더 표시 설명">
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--center" />
          상담센터
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--homework" />
          숙제
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--untrained" />
          미진행
        </span>
      </div>
    </AppCard>
  );
}

type AreaNavigationProps = {
  activeArea: string;
  onAreaChange: (areaId: string) => void;
};

function AreaNavigation({ activeArea, onAreaChange }: AreaNavigationProps) {
  return (
    <nav className="area-section" aria-label="영역별 누적 통계 이동">
      {areaTabs.map((area) => (
        <Button
          aria-pressed={activeArea === area.id}
          className="area-button"
          key={area.id}
          onClick={() => onAreaChange(area.id)}
          size="lg"
          style={{ '--area-color': area.color } as CSSProperties}
          variant={activeArea === area.id ? 'default' : 'outline'}
        >
          <FontAwesomeIcon
            aria-hidden="true"
            className="area-button__icon"
            icon={area.icon}
          />
          <Typography as="span" className="area-button__label" variant="small">
            {area.label}
          </Typography>
        </Button>
      ))}
    </nav>
  );
}

export function OverallStatisticsPage() {
  const [isChildListOpen, setIsChildListOpen] = useState(false);
  const [isNavbarCollapsed, setIsNavbarCollapsed] = useState(false);
  const [activeStatisticsTab, setActiveStatisticsTab] = useState<StatisticsTabId>('overall');
  const [activeArea, setActiveArea] = useState('problem-solving');
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [selectedDate, setSelectedDate] = useState(() => {
    const today = new Date();

    return new Date(today.getFullYear(), today.getMonth(), 6);
  });
  const [difficultySettings, setDifficultySettings] = useState(createDifficultySettings);
  const [difficultySaveMessage, setDifficultySaveMessage] = useState('');
  const calendarMarks = useMemo<TrainingCalendarMark[]>(
    () => {
      const buildDate = (date: number) =>
        new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), date);

      return [
        ...[4, 11, 18].map((date) => ({
          color: flexAccent,
          date: buildDate(date),
          label: '상담센터 훈련',
          status: 'center' as const,
        })),
        ...[5, 12, 28].map((date) => ({
          color: flexAccent,
          date: buildDate(date),
          label: '숙제 훈련',
          status: 'homework' as const,
          variant: 'ring' as const,
        })),
        ...[6, 13, 20, 27].map((date) => ({
          color: flexPrimary,
          date: buildDate(date),
          label: '훈련 미진행',
          status: 'untrained' as const,
        })),
      ];
    },
    [calendarMonth],
  );
  const selectedCalendarMark = useMemo(
    () => findCalendarMark(selectedDate, calendarMarks),
    [calendarMarks, selectedDate],
  );
  const handleCalendarSelect = (date: Date) => {
    const calendarMark = findCalendarMark(date, calendarMarks);

    setSelectedDate(date);

    if (calendarMark?.status === 'untrained') {
      setActiveStatisticsTab('next-difficulty');
      setDifficultySaveMessage('');
      return;
    }

    if (calendarMark) {
      setActiveStatisticsTab('latest-round');
    }
  };
  const updateDifficultySetting = (
    id: DifficultySettingId,
    field: DifficultySettingField,
    value: string,
  ) => {
    setDifficultySettings((current) => ({
      ...current,
      [id]: {
        ...current[id],
        [field]: value,
      },
    }));
    setDifficultySaveMessage('');
  };
  const resetDifficultySettings = () => {
    setDifficultySettings(createDifficultySettings());
    setDifficultySaveMessage('변경 전 난이도로 되돌렸습니다.');
  };
  const saveDifficultySettings = () => {
    setDifficultySaveMessage('다음 게임 난이도를 저장했습니다.');
  };

  if (isChildListOpen) {
    return (
      <main className="overall-page">
        <section className="child-list-page" aria-labelledby="child-list-title">
          <header className="dashboard-header">
            <div className="dashboard-title-group">
              <Typography as="h1" className="dashboard-title" id="child-list-title" variant="h1">
                아이 목록
              </Typography>
              <Typography as="p" variant="muted">
                통계를 확인할 아이를 선택하세요.
              </Typography>
            </div>
          </header>

          <AppCard className="child-list-card">
            <div>
              <Typography as="h2" variant="h2">
                {childName}
              </Typography>
              <Typography as="p" variant="muted">
                최근 학습일: 2026년 5월 6일
              </Typography>
            </div>
            <Button onClick={() => setIsChildListOpen(false)} variant="outline">
              통계 보기
            </Button>
          </AppCard>
        </section>
      </main>
    );
  }

  return (
    <main className="overall-page">
      <Tabs
        className={`statistics-tabs${isNavbarCollapsed ? ' is-collapsed' : ''}`}
        onValueChange={(value) => setActiveStatisticsTab(value as StatisticsTabId)}
        orientation="vertical"
        value={activeStatisticsTab}
      >
        <aside className="statistics-navbar" aria-label="통계 메뉴">
          <Button
            aria-expanded={!isNavbarCollapsed}
            aria-label={isNavbarCollapsed ? '통계 메뉴 펼치기' : '통계 메뉴 접기'}
            className="statistics-navbar-toggle"
            onClick={() => setIsNavbarCollapsed((current) => !current)}
            size="icon"
            title={isNavbarCollapsed ? '메뉴 펼치기' : '메뉴 접기'}
            variant="outline"
          >
            <FontAwesomeIcon aria-hidden="true" icon={faBars} />
          </Button>

          <Button
            aria-label="아이 목록"
            className="statistics-child-button statistics-nav-button"
            onClick={() => setIsChildListOpen(true)}
            size="lg"
            title="아이 목록"
            variant="outline"
          >
            <FontAwesomeIcon
              aria-hidden="true"
              className="statistics-nav-icon"
              icon={faUserGroup}
            />
            <span className="statistics-nav-label">아이 목록</span>
          </Button>

          <TabsList className="statistics-tab-list grid w-full" variant="line">
            {statisticsTabs.map((tab) => (
              <TabsTrigger
                aria-label={tab.label}
                className="statistics-tab-trigger statistics-nav-button w-full"
                key={tab.id}
                title={tab.label}
                value={tab.id}
              >
                <FontAwesomeIcon
                  aria-hidden="true"
                  className="statistics-nav-icon"
                  icon={tab.icon}
                />
                <span className="statistics-nav-label">{tab.label}</span>
              </TabsTrigger>
            ))}
          </TabsList>
        </aside>

        <div className="statistics-panels">
          <TabsContent className="statistics-panel" value="next-difficulty">
            <section className="overall-dashboard" aria-labelledby="next-difficulty-title">
              <header className="dashboard-header">
                <div className="dashboard-title-group">
                  <Typography
                    as="h1"
                    className="dashboard-title"
                    id="next-difficulty-title"
                    variant="h1"
                  >
                    다음 게임 난이도
                  </Typography>
                </div>
              </header>

              <div className="dashboard-content">
                <NextDifficultyPlanner
                  message={difficultySaveMessage}
                  onChange={updateDifficultySetting}
                  onBack={() => setActiveStatisticsTab('overall')}
                  onReset={resetDifficultySettings}
                  onSave={saveDifficultySettings}
                  selectedDate={selectedDate}
                  settings={difficultySettings}
                />

                <TrainingCalendarCard
                  calendarMarks={calendarMarks}
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  onSelect={handleCalendarSelect}
                  selectedDate={selectedDate}
                />
              </div>

              <AreaNavigation activeArea={activeArea} onAreaChange={setActiveArea} />
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="overall">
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

                <TrainingCalendarCard
                  calendarMarks={calendarMarks}
                  month={calendarMonth}
                  onMonthChange={setCalendarMonth}
                  onSelect={handleCalendarSelect}
                  selectedDate={selectedDate}
                />
              </div>

              <AreaNavigation activeArea={activeArea} onAreaChange={setActiveArea} />
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="latest-round">
            <section className="overall-dashboard" aria-labelledby="latest-round-title">
              <header className="dashboard-header">
                <div className="dashboard-title-group">
                  <Typography
                    as="h1"
                    className="dashboard-title"
                    id="latest-round-title"
                    variant="h1"
                  >
                    최신 회차 통계
                  </Typography>
                  <Typography as="p" variant="muted">
                    {formatFullDate(selectedDate)} {selectedCalendarMark?.label ?? '선택한 날짜'}의
                    회차 통계를 확인합니다.
                  </Typography>
                </div>
              </header>

              <AppCard className="round-summary-card">
                <Typography as="h2" variant="h2">
                  {formatFullDate(selectedDate)} 회차
                </Typography>
                <Typography as="p" variant="muted">
                  캘린더의 골드 표시 날짜를 선택하면 해당 훈련일의 회차 통계로 이동합니다.
                </Typography>
              </AppCard>
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="cumulative">
            <section className="overall-dashboard" aria-labelledby="cumulative-title">
              <header className="dashboard-header">
                <div className="dashboard-title-group">
                  <Typography
                    as="h1"
                    className="dashboard-title"
                    id="cumulative-title"
                    variant="h1"
                  >
                    누적 통계
                  </Typography>
                </div>
              </header>
            </section>
          </TabsContent>
        </div>
      </Tabs>
    </main>
  );
}
