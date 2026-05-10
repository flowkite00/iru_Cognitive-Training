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
import { ArrowLeft, LogOut, RotateCcw, Save } from 'lucide-react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  Line,
  LineChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ReferenceDot,
  ReferenceLine,
  XAxis,
  YAxis,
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
] as const;

type AreaId = (typeof areaTabs)[number]['id'];
type AreaGameFilterId = 'all' | 'game-1' | 'game-2' | 'game-3';
type SpecificAreaGameFilterId = Exclude<AreaGameFilterId, 'all'>;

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

const areaGameFilters = [
  { id: 'all', label: '전체' },
  { id: 'game-1', label: '게임 1' },
  { id: 'game-2', label: '게임 2' },
  { id: 'game-3', label: '게임 3' },
] as const satisfies readonly { id: AreaGameFilterId; label: string }[];

const areaGameNames: Record<AreaId, Record<SpecificAreaGameFilterId, string>> = {
  attention: {
    'game-1': 'GO&NO-GO',
    'game-2': '소리나면 탭하기',
    'game-3': '그림자 찾기',
  },
  memory: {
    'game-1': 'N-Back',
    'game-2': '별 위치 기억하기',
    'game-3': '숫자 기억하기',
  },
  language: {
    'game-1': '어휘 맥락 이해',
    'game-2': '추론 말하기',
    'game-3': '상황에 맞는 말하기',
  },
  'problem-solving': {
    'game-1': '하노이탑',
    'game-2': '레이븐 매트릭스',
    'game-3': '퍼즐 맞추기',
  },
};

function getAreaGameFilterLabel(areaId: AreaId, gameId: AreaGameFilterId) {
  if (gameId === 'all') {
    return '전체';
  }

  return areaGameNames[areaId][gameId];
}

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

const areaDetailMeta: Record<AreaId, { label: string; summary: string }> = {
  attention: {
    label: '주의력',
    summary: '회차마다 50문항 평균을 계산해 정답률, 집중도, 반응 속도의 누적 변화를 봅니다.',
  },
  memory: {
    label: '기억력',
    summary: '회차별 50문항 평균으로 기억 수행과 집중 흐름을 비교합니다.',
  },
  language: {
    label: '언어',
    summary: '언어 과제의 회차별 평균 정답률, 집중도, 반응 속도를 게임별로 확인합니다.',
  },
  'problem-solving': {
    label: '문제해결',
    summary: '추론 과제의 회차별 평균 수행과 주의 포인트를 함께 살펴봅니다.',
  },
};

const areaOffsetById: Record<AreaId, number> = {
  attention: 0,
  memory: -4,
  language: 3,
  'problem-solving': 6,
};

const gameOffsetById: Record<AreaGameFilterId, number> = {
  all: 0,
  'game-1': 4,
  'game-2': -3,
  'game-3': 2,
};

type AreaDetailDatum = {
  accuracy: number;
  awayCount: number;
  concentration: number;
  focusDropCount: number;
  questionCount: number;
  reactionTime: number;
  round: string;
  tooFastResponseCount: number;
};

type AreaRobustSummary = {
  accuracyRate: number;
  awayCount: number;
  concentrationOutlier?: AreaDetailDatum;
  focusDropCount: number;
  meanConcentration: number;
  meanReactionTime: number;
  questionCount: number;
  roundCount: number;
  tooFastResponseCount: number;
};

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

function clampMetric(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max);
}

function buildRoundAverageDatum(areaId: AreaId, gameId: AreaGameFilterId, round: number): AreaDetailDatum {
  const areaOffset = areaOffsetById[areaId];
  const gameOffset = gameOffsetById[gameId];
  let correctCount = 0;
  let concentrationTotal = 0;
  let awayCount = 0;
  let focusDropCount = 0;
  let reactionTotal = 0;
  let tooFastResponseCount = 0;
  const questionCount = 50;

  Array.from({ length: questionCount }, (_, index) => {
    const question = index + 1;
    const wave = Math.sin((question + round * 1.3 + areaOffset) * 0.38);
    const roundTrend = round * 0.55;
    const roundReactionShift =
      Math.sin(round * 0.78 + areaOffset * 0.18) * 58 +
      Math.cos(round * 0.42 + gameOffset * 0.12) * 28;
    const questionType = question % 5 === 0 ? 'no-go' : 'go';
    const isCorrect =
      questionType === 'no-go'
        ? Math.cos(question * 0.52 + round * 0.16 + areaOffset) > -0.58
        : Math.sin(question * 0.44 + round * 0.12 + gameOffset) > -0.72;
    const isTooFastResponse = (question + round + Math.abs(areaOffset) + Math.abs(gameOffset)) % 23 === 0;
    const reactionTime = isTooFastResponse
      ? 160 + ((question + round) % 4) * 10
      : Math.round(
          clampMetric(
            640 - round * 3 + areaOffset * 4 - gameOffset * 6 + roundReactionShift + wave * 45 + (question % 9) * 5,
            310,
            1250,
          ),
        );
    const concentration = Math.round(
      clampMetric(
        44 + roundTrend + areaOffset * 0.38 - gameOffset * 0.28 + Math.cos(question * 0.24 + round * 0.18) * 10,
        18,
        82,
      ),
    );
    const isAway = concentration < 30 || (question + round * 2 + Math.abs(areaOffset)) % 19 === 0;

    correctCount += isCorrect ? 1 : 0;
    awayCount += isAway ? 1 : 0;
    concentrationTotal += concentration;
    focusDropCount += concentration < 38 ? 1 : 0;
    reactionTotal += reactionTime;
    tooFastResponseCount += reactionTime <= 200 ? 1 : 0;
  });

  return {
    accuracy: Math.round((correctCount / questionCount) * 100),
    awayCount,
    concentration: Math.round(concentrationTotal / questionCount),
    focusDropCount,
    questionCount,
    reactionTime: Math.round(reactionTotal / questionCount),
    round: `${round}`,
    tooFastResponseCount,
  };
}

function buildAreaDetailData(areaId: AreaId, gameId: AreaGameFilterId): AreaDetailDatum[] {
  return Array.from({ length: 18 }, (_, index) => buildRoundAverageDatum(areaId, gameId, index + 1));
}

function buildAreaRobustSummary(data: AreaDetailDatum[]): AreaRobustSummary {
  const latest = data[data.length - 1];
  const concentrationOutlier = data.find((item) => item.focusDropCount >= 8);

  return {
    accuracyRate: latest.accuracy,
    awayCount: latest.awayCount,
    concentrationOutlier,
    focusDropCount: latest.focusDropCount,
    meanConcentration: latest.concentration,
    meanReactionTime: latest.reactionTime,
    questionCount: latest.questionCount,
    roundCount: data.length,
    tooFastResponseCount: latest.tooFastResponseCount,
  };
}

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

function AreaRoundTooltip({ active, label, payload }: AreaRoundTooltipProps) {
  const datum = payload?.[0]?.payload;

  if (!active || !datum) {
    return null;
  }

  return (
    <div className="area-round-tooltip">
      <div className="area-round-tooltip__title">{label}회차</div>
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
          <strong>{datum.tooFastResponseCount}문항</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--warning" />
          <span>Away</span>
          <strong>{datum.awayCount}문항</strong>
        </div>
        <div>
          <span className="area-round-tooltip__dot area-round-tooltip__dot--warning" />
          <span>집중 이탈</span>
          <strong>{datum.focusDropCount}문항</strong>
        </div>
      </div>
    </div>
  );
}

type AreaDetailChartsProps = {
  areaId: AreaId;
  onBack: () => void;
};

function AreaDetailCharts({ areaId, onBack }: AreaDetailChartsProps) {
  const [activeGame, setActiveGame] = useState<AreaGameFilterId>('all');
  const areaMeta = areaDetailMeta[areaId];
  const chartData = useMemo(() => buildAreaDetailData(areaId, activeGame), [activeGame, areaId]);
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
              style={{ '--latest-reaction-ratio': `${Math.min((robustSummary.meanReactionTime / 1000) * 100, 100)}%` } as CSSProperties}
            >
              <div className="area-response-section__header">
                <Typography as="h2" className="area-response-section__title" variant="h2">
                  반응속도 추이
                </Typography>
                <div className="area-response-section__chips" aria-label="반응속도 요약">
                  <span>최근 {robustSummary.meanReactionTime}ms</span>
                  <span>안정 추이</span>
                  <span>200ms 이하 {robustSummary.tooFastResponseCount}문항</span>
                </div>
              </div>
              <div className="area-response-meter" aria-hidden="true">
                <span />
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
  const [activeRoundArea, setActiveRoundArea] = useState<AreaId>(areaTabs[0].id);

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
              setActiveRoundArea(value as AreaId);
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
  activeArea: AreaId;
  onAreaChange: (areaId: AreaId) => void;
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

type OverallStatisticsPageProps = {
  onBackToLogin: () => void;
};

export function OverallStatisticsPage({ onBackToLogin }: OverallStatisticsPageProps) {
  const [isChildListOpen, setIsChildListOpen] = useState(false);
  const [isNavbarCollapsed, setIsNavbarCollapsed] = useState(false);
  const [activeStatisticsTab, setActiveStatisticsTab] = useState<StatisticsTabId>('overall');
  const [activeArea, setActiveArea] = useState<AreaId>('problem-solving');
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
  const openAreaDetail = (areaId: AreaId) => {
    setActiveArea(areaId);
    setActiveStatisticsTab('cumulative');
  };
  const closeAreaDetail = () => {
    setActiveStatisticsTab('overall');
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

          <Button
            aria-label="로그인으로 돌아가기"
            className="statistics-login-button statistics-nav-button"
            onClick={onBackToLogin}
            size="lg"
            title="로그인으로 돌아가기"
            variant="outline"
          >
            <LogOut aria-hidden="true" className="statistics-nav-icon" />
            <span className="statistics-nav-label">로그인으로</span>
          </Button>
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

              <AreaNavigation activeArea={activeArea} onAreaChange={openAreaDetail} />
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

              <AreaNavigation activeArea={activeArea} onAreaChange={openAreaDetail} />
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="latest-round">
            <RoundStatisticsDashboard
              onBack={() => setActiveStatisticsTab('overall')}
              selectedDate={selectedDate}
            />
          </TabsContent>

          <TabsContent className="statistics-panel" value="cumulative">
            <AreaDetailCharts areaId={activeArea} onBack={closeAreaDetail} />
          </TabsContent>
        </div>
      </Tabs>
    </main>
  );
}
