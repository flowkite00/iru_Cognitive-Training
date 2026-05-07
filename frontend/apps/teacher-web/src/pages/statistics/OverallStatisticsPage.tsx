import { useMemo, useState } from 'react';
import type { CSSProperties } from 'react';

import {
  faBars,
  faBookOpen,
  faBrain,
  faChartLine,
  faChartPie,
  faClockRotateLeft,
  faCommentDots,
  faGamepad,
  faPuzzlePiece,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ArrowLeft, RotateCcw, Save } from 'lucide-react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from 'recharts';

import {
  ChartLineMultiple,
  type ChartLineMultipleDatum,
} from '@/components/chart-line-multiple';
import { Badge } from '@/components/ui/badge';
import {
  Button as ShadButton,
} from '@/components/ui/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card';
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from '@/components/ui/chart';
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemHeader,
  ItemTitle,
} from '@/components/ui/item';
import { ScrollArea } from '@/components/ui/scroll-area';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/components/ui/tabs';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/components/ui/toggle-group';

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

function formatCompactDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}.${month}.${day}`;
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

type RoundScoreTrendDatum = ChartLineMultipleDatum;

type WrongGameItem = {
  area: string;
  detail: string;
  game: string;
  score: string;
};

const roundScoreChartConfig = {
  attentionScore: {
    color: 'var(--chart-1)',
    label: '집중도',
  },
  correctRate: {
    color: 'var(--chart-2)',
    label: '정답률',
  },
} satisfies ChartConfig;

const roundScoreTrendData: RoundScoreTrendDatum[] = [
  { attentionScore: 76, correctRate: 68, problem: '1' },
  { attentionScore: 82, correctRate: 72, problem: '2' },
  { attentionScore: 70, correctRate: 64, problem: '3' },
  { attentionScore: 88, correctRate: 84, problem: '4' },
  { attentionScore: 74, correctRate: 71, problem: '5' },
  { attentionScore: 79, correctRate: 78, problem: '6' },
];

const wrongGameItems: WrongGameItem[] = [
  {
    area: '주의력',
    detail: 'NO-GO 자극에서 2회 터치',
    game: 'GO / NO-GO',
    score: '정답률 72점',
  },
  {
    area: '기억력',
    detail: '3-back 문항에서 이전 위치 혼동',
    game: 'N-Back',
    score: '정답률 75점',
  },
  {
    area: '문제해결',
    detail: '규칙 전환 문항에서 선택 지연',
    game: '하노이탑',
    score: '완료율 80점',
  },
];

const aiAnalysisSpecItems = [
  '하루 총평',
  '강점 영역',
  '반복 오답 패턴',
  '다음 회차 제안',
] as const;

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
            <ChartTooltip content={<ChartTooltipContent />} cursor={false} />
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
      <CardHeader className="difficulty-planner-header">
        <div className="difficulty-planner-title-group">
          <CardTitle className="difficulty-planner-title">훈련 난이도 선택</CardTitle>
          <CardDescription className="difficulty-planner-description">
            {formatFullDate(selectedDate)} 미진행 훈련의 다음 게임과 난이도를 선택합니다.
          </CardDescription>
        </div>
        <CardAction>
          <ShadButton
            aria-label="레이더 차트로 돌아가기"
            className="difficulty-back-button"
            onClick={onBack}
            size="sm"
            variant="default"
          >
            <ArrowLeft aria-hidden="true" />
            뒤로
          </ShadButton>
        </CardAction>
      </CardHeader>

      <CardContent className="difficulty-planner-content">
        <div className="difficulty-setting-grid">
          {difficultyGameOptions.map((item) => (
            <fieldset className="difficulty-setting-card" key={item.id}>
              <legend className="difficulty-setting-card__legend">{item.areaLabel}</legend>
              <div className="difficulty-field">
                <span className="difficulty-field__label">게임</span>
                <Select
                  onValueChange={(value) => onChange(item.id, 'game', value)}
                  value={settings[item.id].game}
                >
                  <SelectTrigger
                    aria-label={`${item.areaLabel} 게임 선택`}
                    className="difficulty-select"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {item.games.map((game) => (
                    <SelectItem key={game} value={game}>
                      {game}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="difficulty-field">
                <span className="difficulty-field__label">난이도</span>
                <Select
                  onValueChange={(value) => onChange(item.id, 'difficulty', value)}
                  value={settings[item.id].difficulty}
                >
                  <SelectTrigger
                    aria-label={`${item.areaLabel} 난이도 선택`}
                    className="difficulty-select difficulty-select--level"
                  >
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                  {difficultyLevelOptions.map((level) => (
                    <SelectItem key={level} value={level}>
                      {level}
                    </SelectItem>
                  ))}
                  </SelectContent>
                </Select>
              </div>
            </fieldset>
          ))}
        </div>

        <div className="difficulty-actions">
          <Typography as="p" className="difficulty-save-message" role="status" variant="muted">
            {message}
          </Typography>
          <div className="difficulty-action-buttons">
            <ShadButton className="difficulty-action-button" onClick={onReset} variant="outline">
              <RotateCcw aria-hidden="true" />
              취소
            </ShadButton>
            <ShadButton className="difficulty-action-button" onClick={onSave}>
              <Save aria-hidden="true" />
              저장
            </ShadButton>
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

type RoundScoreChartCardProps = {
  selectedDate: Date;
};

function RoundScoreChartCard({ selectedDate }: RoundScoreChartCardProps) {
  return (
    <Card className="model-card round-stat-card" aria-label="회차 통계 그래프">
      <CardHeader className="round-stat-header">
        <div className="round-stat-heading">
          <CardDescription className="round-card-eyebrow">
            {formatCompactDate(selectedDate)}
          </CardDescription>
          <CardTitle className="round-card-title">문항별 정오답률 점수</CardTitle>
        </div>
        <CardAction>
          <Badge className="round-score-badge" variant="outline">
            82점
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="round-stat-content">
        <div className="round-chart-panel">
          <ChartLineMultiple
            className="round-trend-chart"
            config={roundScoreChartConfig}
            data={roundScoreTrendData}
            xAxisFormatter={(value) => `${value}번`}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function WrongGameCard() {
  return (
    <AppCard aria-label="오답 게임" className="calendar-card wrong-game-card">
      <div className="wrong-game-header">
        <div>
          <Typography as="p" className="round-card-eyebrow" variant="small">
            오답게임
          </Typography>
          <Typography as="h2" className="round-card-title" variant="h2">
            다시 볼 문항
          </Typography>
        </div>
        <Badge className="wrong-game-count" variant="outline">
          {wrongGameItems.length}개
        </Badge>
      </div>

      <ScrollArea className="wrong-game-scroll">
        <ItemGroup className="wrong-game-list">
          {wrongGameItems.map((item) => (
            <Item
              className="wrong-game-item"
              key={`${item.area}-${item.game}`}
              variant="outline"
            >
              <ItemContent className="wrong-game-item__content">
                <ItemHeader className="wrong-game-item__topline">
                  <Badge className="wrong-game-area" variant="secondary">
                    {item.area}
                  </Badge>
                </ItemHeader>
                <ItemTitle className="wrong-game-title">{item.game}</ItemTitle>
                <ItemDescription className="wrong-game-detail">{item.detail}</ItemDescription>
              </ItemContent>
              <ItemActions className="wrong-game-actions">
                <Badge className="wrong-game-score" variant="outline">
                  {item.score}
                </Badge>
              </ItemActions>
            </Item>
          ))}
        </ItemGroup>
      </ScrollArea>
    </AppCard>
  );
}

type RoundStatisticsDashboardProps = {
  onBack: () => void;
  selectedDate: Date;
};

function RoundStatisticsDashboard({
  onBack,
  selectedDate,
}: RoundStatisticsDashboardProps) {
  const [activeRoundArea, setActiveRoundArea] = useState(areaTabs[0].id);

  return (
    <section className="overall-dashboard round-dashboard" aria-labelledby="latest-round-title">
      <header className="dashboard-header round-dashboard-header">
        <div className="dashboard-title-group">
          <Typography as="h1" className="dashboard-title" id="latest-round-title" variant="h1">
            회차 통계
          </Typography>
        </div>
        <ShadButton className="round-back-button" onClick={onBack} size="sm" variant="outline">
          <ArrowLeft aria-hidden="true" />
          back
        </ShadButton>
      </header>

      <div className="round-dashboard-body">
        <ToggleGroup
          aria-label="영역별 회차 요약"
          className="round-domain-tabs"
          onValueChange={(value) => {
            if (value) {
              setActiveRoundArea(value);
            }
          }}
          type="single"
          value={activeRoundArea}
        >
          {areaTabs.map((area) => (
            <ToggleGroupItem
              aria-label={area.label}
              className="round-domain-tab"
              key={area.id}
              value={area.id}
            >
              {area.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>

        <div className="dashboard-content dashboard-content--round">
          <RoundScoreChartCard selectedDate={selectedDate} />
          <WrongGameCard />
        </div>
      </div>

      <section className="round-analysis-section" aria-labelledby="round-analysis-title">
        <AppCard className="round-analysis-card">
          <div className="round-analysis-inner">
            <Typography as="h2" id="round-analysis-title" variant="h2">
              분석 결과 확인하기
            </Typography>
            <Typography as="p" className="round-analysis-description" variant="muted">
              AI 분석 프롬프트가 연결되면 이 규격 안에 회차별 종합 분석이 표시됩니다.
            </Typography>

            <div className="round-analysis-grid" aria-label="AI 분석 결과 규격">
              {aiAnalysisSpecItems.map((item) => (
                <div className="round-analysis-slot" key={item}>
                  <span>{item}</span>
                  <div className="round-analysis-lines" aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </AppCard>
      </section>
    </section>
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
            <RoundStatisticsDashboard
              onBack={() => setActiveStatisticsTab('overall')}
              selectedDate={selectedDate}
            />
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
