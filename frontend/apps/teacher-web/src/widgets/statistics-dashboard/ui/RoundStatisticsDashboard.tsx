import { CalendarDays } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';


import {
  getTrainingSessionProblemGraph,
  type TrainingSessionProblemGraphPoint,
  type TrainingSessionProblemGraphResponse,
} from '../api';
import { areaTabs } from '../model/navigation';

import {
  aiAnalysisSpecItems,
  buildRoundGameStats,
  type AreaId,
  type RoundGameStats,
  type TrainingCalendarMark,
  type WrongGameItem,
} from '@/entities/statistics';
import type { AiAnalysisDashboard, AiReportItem } from '@/features/ai-analysis';
import {
  type DifficultySettingState,
} from '@/features/difficulty-planner';
import { formatCompactDate } from '@/shared/lib/date';
import { Calendar, Card as AppCard, Typography } from '@/shared/ui';
import { ChartLineMultiple } from '@/shared/ui/chart-line-multiple';
import type { ChartLineDataKey } from '@/shared/ui/chart-line-multiple';
import { Badge } from '@/shared/ui/primitives/badge';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/primitives/card';
import type { ChartConfig } from '@/shared/ui/primitives/chart';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/ui/primitives/toggle-group';


import './RoundStatisticsDashboard.css';

const domainIdByAreaId: Record<AreaId, number> = {
  attention: 1,
  language: 3,
  memory: 2,
  'problem-solving': 4,
};

const roundScoreChartConfig = {
  attentionScore: {
    color: 'var(--chart-1)',
    label: '집중도',
  },
  reactionSeconds: {
    color: 'var(--chart-2)',
    label: '반응속도',
  },
} satisfies ChartConfig;

const aiReportFallbackItems: AiReportItem[] = aiAnalysisSpecItems.map((item) => ({
  detail: 'AI 분석 API가 연결되면 이 영역에 상담사용 분석이 표시됩니다.',
  evidence: 'pending',
  title: item,
}));

type RoundChartMode = 'attention' | 'both' | 'reaction';

const roundChartModeOptions: { label: string; value: RoundChartMode }[] = [
  { label: '같이 보기', value: 'both' },
  { label: '집중도', value: 'attention' },
  { label: '반응속도', value: 'reaction' },
];

function getOverallReport(analysis: AiAnalysisDashboard | null): AiReportItem {
  if (!analysis?.report) {
    return {
      ...aiReportFallbackItems[0],
      title: '회차 총평',
    };
  }

  return {
    detail: convertMillisecondsText(analysis.report.overallSummary),
    evidence: convertMillisecondsText(analysis.report.facts[0] ?? 'AI report'),
    title: '회차 총평',
  };
}

function getAverageScore(roundStats: RoundGameStats, dataKey: ChartLineDataKey) {
  if (roundStats.trend.length === 0) {
    return 0;
  }

  const total = roundStats.trend.reduce((sum, item) => sum + (item[dataKey] ?? 0), 0);

  return Math.round(total / roundStats.trend.length);
}

function getAverageCorrectRate(roundStats: RoundGameStats) {
  if (roundStats.trend.length === 0) {
    return 0;
  }

  const total = roundStats.trend.reduce((sum, item) => sum + item.correctRate, 0);

  return Math.round(total / roundStats.trend.length);
}

function averageTrendReactionMs(roundStats: RoundGameStats) {
  const values = roundStats.trend
    .map((item) => item.reactionMs ?? (isNumber(item.reactionSeconds) ? item.reactionSeconds * 1000 : null))
    .filter(isNumber);

  return average(values);
}

type RoundProblemGraphPair = {
  attention: TrainingSessionProblemGraphResponse;
  reaction: TrainingSessionProblemGraphResponse;
};

type RoundAnalysisAreaCard = {
  emphasis: string;
  metrics: {
    label: string;
    value: string;
  }[];
  summary: string;
  suggestion: string;
  title: string;
};

function buildAnalysisAreaCards(
  analysis: AiAnalysisDashboard | null,
  roundStatsByArea: Record<AreaId, RoundGameStats>,
  difficultySettings: DifficultySettingState,
): RoundAnalysisAreaCard[] {
  return areaTabs.map((area) => {
    const stats = roundStatsByArea[area.id];
    const metricSummary = getRoundAnalysisMetricSummary(stats);
    const gameAnalysis = getAreaGameAnalysis(analysis, area.id);
    const reportItem = getAreaReportItem(analysis, area.id);
    const difficulty = difficultySettings[area.id].difficulty;

    return {
      emphasis: convertMillisecondsText(
        gameAnalysis?.concern ?? reportItem?.title ?? buildMetricEmphasis(metricSummary),
      ),
      metrics: [
        { label: '정답률', value: `${formatPercent(metricSummary.accuracyPercent)}` },
        { label: '문항', value: metricSummary.correctText },
        { label: '평균 반응', value: formatReactionMs(metricSummary.averageReactionMs) },
        { label: '집중 비율', value: `${formatPercent(metricSummary.focusPercent)}` },
      ],
      summary: convertMillisecondsText(
        gameAnalysis?.observation ?? reportItem?.detail ?? buildAreaSummary(area.label, metricSummary),
      ),
      suggestion: convertMillisecondsText(gameAnalysis?.recommendation ?? buildAreaSuggestion(metricSummary)),
      title: `${area.label} / ${stats.game} · ${difficulty}`,
    };
  });
}

function getAreaGameAnalysis(
  analysis: AiAnalysisDashboard | null,
  areaId: AreaId,
) {
  const domainId = domainIdByAreaId[areaId];

  return analysis?.report.gameAnalyses?.find((item) => item.domainId === domainId) ?? null;
}

function getAreaReportItem(
  analysis: AiAnalysisDashboard | null,
  areaId: AreaId,
): AiReportItem | null {
  const report = analysis?.report;

  if (!report) {
    return null;
  }

  switch (areaId) {
    case 'attention':
      return report.cautions[0] ?? report.repeatedMistakes[0] ?? report.strengths[0] ?? null;
    case 'memory':
      return report.strengths[1] ?? report.strengths[0] ?? report.cautions[0] ?? null;
    case 'language':
      return report.strengths[0] ?? report.nextSessionSuggestion[0] ?? null;
    case 'problem-solving':
      return report.repeatedMistakes[0] ?? report.nextSessionSuggestion[0] ?? null;
  }
}

function getRoundAnalysisMetricSummary(roundStats: RoundGameStats) {
  const answers = roundStats.wrongItems.flatMap((item) =>
    item.type === 'answer' ? item.answers : [],
  );
  const scoredAnswers = answers.filter((answer) => typeof answer.isCorrect === 'boolean');
  const correctCount = scoredAnswers.filter((answer) => answer.isCorrect).length;
  const totalCount = scoredAnswers.length > 0 ? scoredAnswers.length : Math.max(answers.length, roundStats.trend.length);
  const accuracyPercent =
    scoredAnswers.length > 0
      ? (correctCount / scoredAnswers.length) * 100
      : getAverageCorrectRate(roundStats);
  const reactionValues = answers
    .map((answer) => answer.reactionMs ?? answer.durationMs)
    .filter(isNumber);
  const averageReactionMs = average(reactionValues);

  return {
    accuracyPercent,
    averageReactionMs,
    correctCount,
    correctText: scoredAnswers.length > 0 ? `${correctCount}/${scoredAnswers.length}` : `${totalCount}개`,
    focusPercent: roundStats.focusScore,
    totalCount,
  };
}

function buildMetricEmphasis(metricSummary: ReturnType<typeof getRoundAnalysisMetricSummary>) {
  if (metricSummary.accuracyPercent < 70) {
    return '정답률이 낮아 선택 과정의 확신도를 함께 확인해야 합니다.';
  }

  if (metricSummary.focusPercent < 70) {
    return '주의집중 지표가 흔들려 풀이 중 이탈 여부를 확인해야 합니다.';
  }

  return '두드러진 충동 반응 지표는 크지 않습니다.';
}

function buildAreaSummary(
  areaLabel: string,
  metricSummary: ReturnType<typeof getRoundAnalysisMetricSummary>,
) {
  if (metricSummary.accuracyPercent >= 85) {
    return `${areaLabel} 영역은 정답률이 안정적이며 같은 유형의 과제를 비교적 잘 처리했습니다.`;
  }

  if (metricSummary.accuracyPercent >= 70) {
    return `${areaLabel} 영역은 중간 수준의 수행을 보였고, 같은 유형을 한 번 더 확인하면 좋습니다.`;
  }

  return `${areaLabel} 영역은 과제 이해, 선택 확신도, 주의 상태를 함께 확인해야 합니다.`;
}

function buildAreaSuggestion(metricSummary: ReturnType<typeof getRoundAnalysisMetricSummary>) {
  if (metricSummary.accuracyPercent < 70 || metricSummary.focusPercent < 70) {
    return '다음 회차에서 같은 유형을 다시 제시해 정확도와 반응 안정성을 확인하는 것이 좋습니다.';
  }

  return '다음 회차에서 같은 영역은 유지하거나 난이도 상향을 검토할 수 있습니다.';
}

function formatPercent(value: number | null | undefined) {
  return `${Math.round(value ?? 0)}.0%`;
}

function hasProblemGraphPoints(graphs: RoundProblemGraphPair | null | undefined) {
  return (graphs?.attention.games ?? []).some((game) => game.points.length > 0);
}

function hasEveryAreaProblemGraphPoints(
  graphsByArea: Partial<Record<AreaId, RoundProblemGraphPair>> | null,
) {
  return areaTabs.every((area) => hasProblemGraphPoints(graphsByArea?.[area.id]));
}

type RoundScoreChartCardProps = {
  difficulty: string;
  roundStats: RoundGameStats;
  selectedDate: Date;
};

function RoundScoreChartCard({
  difficulty,
  roundStats,
  selectedDate,
}: RoundScoreChartCardProps) {
  const [chartMode, setChartMode] = useState<RoundChartMode>('both');
  const [activeChartProblem, setActiveChartProblem] = useState<string | null>(null);
  const seriesKeys: ChartLineDataKey[] =
    chartMode === 'attention'
      ? ['attentionScore']
      : chartMode === 'reaction'
        ? ['reactionSeconds']
        : ['attentionScore', 'reactionSeconds'];
  const chartTitle =
    chartMode === 'attention'
      ? '문항별 집중도'
      : chartMode === 'reaction'
        ? '문항별 반응속도'
        : '문항별 집중도 / 반응속도';
  const scoreLabel =
    chartMode === 'attention'
      ? `${getAverageScore(roundStats, 'attentionScore')}점`
      : chartMode === 'reaction'
        ? `평균 ${formatReactionMs(averageTrendReactionMs(roundStats))}`
        : `집중 ${getAverageScore(roundStats, 'attentionScore')}점 · 반응 ${formatReactionMs(averageTrendReactionMs(roundStats))}`;
  const primaryLabel = roundStats.summaryPrimaryLabel ?? '정오답률';
  const primaryValue = roundStats.summaryPrimaryValue ?? `${roundStats.averageScore}점`;
  const secondaryLabel = roundStats.summarySecondaryLabel ?? '완료율';
  const secondaryValue = roundStats.summarySecondaryValue ?? `${roundStats.completionRate}%`;
  const attentionAverage = `${getAverageScore(roundStats, 'attentionScore')}점`;
  const reactionAverage = formatReactionMs(averageTrendReactionMs(roundStats));

  return (
    <Card className="model-card round-stat-card" aria-label="회차 통계 그래프">
      <CardHeader className="round-stat-header">
        <div className="round-stat-heading">
          <CardDescription className="round-card-eyebrow">
            {formatCompactDate(selectedDate)} · {roundStats.game} · {difficulty}
          </CardDescription>
          <CardTitle className="round-card-title">{chartTitle}</CardTitle>
        </div>
        <CardAction>
          <Badge className="round-score-badge" variant="outline">{scoreLabel}</Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="round-stat-content">
        <ToggleGroup
          aria-label="회차 그래프 지표 선택"
          className="round-metric-toggle"
          onValueChange={(value) => {
            if (value) {
              setChartMode(value as RoundChartMode);
            }
          }}
          type="single"
          value={chartMode}
        >
          {roundChartModeOptions.map((option) => (
            <ToggleGroupItem
              className="round-metric-toggle__item"
              key={option.value}
              value={option.value}
            >
              {option.label}
            </ToggleGroupItem>
          ))}
        </ToggleGroup>
        <div className="round-stat-summary">
          <div>
            <span>{primaryLabel}</span>
            <strong>{primaryValue}</strong>
          </div>
          <div>
            <span>{secondaryLabel}</span>
            <strong>{secondaryValue}</strong>
          </div>
          <p>{roundStats.insight}</p>
        </div>
        <div className="round-chart-panel">
          {chartMode === 'both' ? (
            <div className="round-chart-stack">
              <div className="round-chart-mini">
                <div className="round-chart-mini__header">
                  <span>집중도</span>
                  <strong>{attentionAverage}</strong>
                </div>
                <ChartLineMultiple
                  activeProblem={activeChartProblem}
                  className="round-trend-chart round-trend-chart--compact"
                  config={roundScoreChartConfig}
                  data={roundStats.trend}
                  hideXAxis
                  onActiveProblemChange={setActiveChartProblem}
                  seriesKeys={['attentionScore']}
                  tooltipKeys={['attentionScore', 'reactionSeconds']}
                  xAxisFormatter={(value) => `${value}번`}
                />
              </div>
              <div className="round-chart-mini">
                <div className="round-chart-mini__header">
                  <span>반응속도</span>
                  <strong>{reactionAverage}</strong>
                </div>
                <ChartLineMultiple
                  activeProblem={activeChartProblem}
                  className="round-trend-chart round-trend-chart--compact"
                  config={roundScoreChartConfig}
                  data={roundStats.trend}
                  onActiveProblemChange={setActiveChartProblem}
                  seriesKeys={['reactionSeconds']}
                  tooltipKeys={['attentionScore', 'reactionSeconds']}
                  xAxisFormatter={(value) => `${value}번`}
                />
              </div>
            </div>
          ) : (
            <ChartLineMultiple
              className="round-trend-chart"
              config={roundScoreChartConfig}
              data={roundStats.trend}
              seriesKeys={seriesKeys}
              xAxisFormatter={(value) => `${value}번`}
            />
          )}
        </div>
      </CardContent>
    </Card>
  );
}

function WrongGameDetail({ item }: { item: WrongGameItem }) {
  if (item.type === 'observation') {
    return (
      <div className="wrong-game-observation">
        <p className="wrong-game-detail">{item.summary}</p>
        <ul className="wrong-game-insight-list" aria-label="자율 제공 정보">
          {item.insightItems.map((insight) => (
            <li key={insight}>{insight}</li>
          ))}
        </ul>
      </div>
    );
  }

  if (item.answers.length === 0) {
    return (
      <p className="wrong-game-detail">
        API가 연결되면 이 영역에 훈련의 전체 문항 풀이가 표시됩니다.
      </p>
    );
  }

  return (
    <ol className="wrong-game-answer-list" aria-label={`${item.game} 전체 문항 풀이`}>
      {item.answers.map((answer) => (
        <li className="wrong-game-answer-row" key={`${item.game}-${answer.problemNumber}`}>
          <div className="wrong-game-answer-row__header">
            <span>{answer.problemNumber}번 문제</span>
            {typeof answer.isCorrect === 'boolean' ? (
              <Badge
                className={`wrong-game-result-badge ${
                  answer.isCorrect ? 'is-correct' : 'is-wrong'
                }`}
                variant="outline"
              >
                {answer.isCorrect ? '정답' : '오답'}
              </Badge>
            ) : (
              <Badge className="wrong-game-result-badge is-correct" variant="outline">
                풀이 기록
              </Badge>
            )}
          </div>
          <dl className="wrong-game-answer-grid" aria-label={`${answer.problemNumber}번 문항 정보`}>
            {answer.problemResultId !== undefined ? (
              <>
                <div>
                  <dt>문제 결과 ID</dt>
                  <dd>{answer.problemResultId}</dd>
                </div>
                <div>
                  <dt>문제 ID</dt>
                  <dd>{answer.problemId ?? '-'}</dd>
                </div>
                <div>
                  <dt>집중도</dt>
                  <dd>{formatScore(answer.attentionScore)}점</dd>
                </div>
                <div>
                  <dt>반응속도</dt>
                  <dd>{formatReactionMs(answer.reactionMs)}</dd>
                </div>
                <div>
                  <dt>풀이 시간</dt>
                  <dd>{formatReactionMs(answer.durationMs)}</dd>
                </div>
                <div>
                  <dt>제출 시각</dt>
                  <dd>{formatTimestamp(answer.submittedAt)}</dd>
                </div>
              </>
            ) : (
              <>
                <div className={answer.isCorrect ? 'is-correct' : 'is-wrong'}>
                  <dt>정오답 여부</dt>
                  <dd>{answer.isCorrect ? '정답' : '오답'}</dd>
                </div>
                <div>
                  <dt>문제</dt>
                  <dd>{answer.problem}</dd>
                </div>
                <div>
                  <dt>아이가 고른 것</dt>
                  <dd>{answer.childAnswer}</dd>
                </div>
                <div>
                  <dt>정답</dt>
                  <dd>{answer.correctAnswer}</dd>
                </div>
              </>
            )}
          </dl>
        </li>
      ))}
    </ol>
  );
}

function WrongGameEntry({ item }: { item: WrongGameItem }) {
  return (
    <article className="wrong-game-entry">
      <div className="wrong-game-entry__header">
        <div className="wrong-game-entry__title-group">
          <Badge className="wrong-game-area" variant="secondary">
            {item.area}
          </Badge>
          <Typography as="h3" className="wrong-game-title" variant="h3">
            {item.game}
          </Typography>
        </div>
        <Badge className="wrong-game-score" variant="outline">
          {item.correctRateScore}
        </Badge>
      </div>
      <WrongGameDetail item={item} />
    </article>
  );
}

function WrongGameCard({ items }: { items: readonly WrongGameItem[] }) {
  const firstItem = items[0];
  const title = firstItem ? `${firstItem.area} 게임 풀이` : '영역별 게임 풀이';

  return (
    <AppCard aria-label="오답 게임" className="wrong-game-card">
      <div className="wrong-game-header">
        <div>
          <Typography as="p" className="round-card-eyebrow" variant="small">
            오답게임
          </Typography>
          <Typography as="h2" className="round-card-title" variant="h2">
            {title}
          </Typography>
        </div>
        <Badge className="wrong-game-count" variant="outline">
          정오답률 점수
        </Badge>
      </div>

      <div className="wrong-game-scroll">
        <div className="wrong-game-list" aria-label={`${title} 문제별 풀이`}>
          {items.map((item, index) => (
            <WrongGameEntry item={item} key={`${item.areaId}-${item.game}-${index}`} />
          ))}
        </div>
      </div>
    </AppCard>
  );
}

type RoundStatisticsDashboardProps = {
  aiAnalysis: AiAnalysisDashboard | null;
  aiError: string;
  calendarMarks: TrainingCalendarMark[];
  calendarMonth: Date;
  childId: number | null;
  difficultySettings: DifficultySettingState;
  isAiLoading: boolean;
  onCalendarMonthChange: (month: Date) => void;
  onCalendarSelect: (date: Date) => boolean;
  selectedDate: Date;
  trainingSessionId: number | null;
};

export function RoundStatisticsDashboard({
  aiAnalysis,
  aiError,
  calendarMarks,
  calendarMonth,
  childId,
  difficultySettings,
  isAiLoading,
  onCalendarMonthChange,
  onCalendarSelect,
  selectedDate,
  trainingSessionId,
}: RoundStatisticsDashboardProps) {
  const [activeRoundArea, setActiveRoundArea] = useState<AreaId>(areaTabs[0].id);
  const [problemGraphsByArea, setProblemGraphsByArea] = useState<
    Partial<Record<AreaId, RoundProblemGraphPair>> | null
  >(null);
  const [problemGraphError, setProblemGraphError] = useState('');
  const overallReport = getOverallReport(aiAnalysis);
  const activeDifficulty = difficultySettings[activeRoundArea].difficulty;
  const isProblemGraphLoading =
    childId !== null && trainingSessionId !== null && problemGraphsByArea === null && !problemGraphError;
  const hasActiveRoundData = hasProblemGraphPoints(problemGraphsByArea?.[activeRoundArea]);
  const hasAllAnalysisData = hasEveryAreaProblemGraphPoints(problemGraphsByArea);
  const isAiReportGenerating =
    aiAnalysis?.status === 'analysis_pending' || aiAnalysis?.report.source === 'analysis_pending';
  const canShowRoundData =
    trainingSessionId !== null && problemGraphsByArea !== null && !problemGraphError && hasActiveRoundData;
  const canShowAnalysisReport =
    canShowRoundData && hasAllAnalysisData && aiAnalysis !== null && !isAiReportGenerating && !aiError;
  const hasLoadedProblemGraphs = trainingSessionId !== null && problemGraphsByArea !== null && !problemGraphError;
  const isAiReportMissing =
    hasLoadedProblemGraphs && hasAllAnalysisData && aiAnalysis === null && !isAiReportGenerating && !aiError;
  const isAnalysisDataIncomplete =
    hasLoadedProblemGraphs && !hasAllAnalysisData && !aiError;
  const visibleProblemGraphError =
    childId === null
      ? ''
      : trainingSessionId === null
        ? '선택한 날짜의 훈련 세션을 찾지 못했습니다.'
        : problemGraphError;
  const roundStatsByArea = useMemo(
    () =>
      Object.fromEntries(
        areaTabs.map((area) => {
          const graphs = problemGraphsByArea?.[area.id];
          const setting = difficultySettings[area.id];
          const stats = graphs
            ? toRoundGameStats(graphs.attention, graphs.reaction, area.id)
            : buildRoundGameStats(area.id, setting.game, setting.difficulty);

          return [area.id, stats];
        }),
      ) as Record<AreaId, RoundGameStats>,
    [difficultySettings, problemGraphsByArea],
  );
  const roundStats = roundStatsByArea[activeRoundArea];
  const analysisAreaCards = useMemo(
    () => buildAnalysisAreaCards(aiAnalysis, roundStatsByArea, difficultySettings),
    [aiAnalysis, difficultySettings, roundStatsByArea],
  );
  const latestDifficulty = activeDifficulty;

  useEffect(() => {
    if (childId === null || trainingSessionId === null) {
      setProblemGraphsByArea(null);
      setProblemGraphError('');
      return;
    }

    let isMounted = true;

    setProblemGraphsByArea(null);
    setProblemGraphError('');

    Promise.all(
      areaTabs.map(async (area) => {
        const [attentionGraph, reactionGraph] = await Promise.all([
          getTrainingSessionProblemGraph(trainingSessionId, domainIdByAreaId[area.id], undefined, 1),
          getTrainingSessionProblemGraph(trainingSessionId, domainIdByAreaId[area.id], undefined, 2),
        ]);

        return [area.id, { attention: attentionGraph, reaction: reactionGraph }] as const;
      }),
    )
      .then((areaGraphEntries) => {
        if (isMounted) {
          setProblemGraphsByArea(Object.fromEntries(areaGraphEntries));
          setProblemGraphError('');
        }
      })
      .catch((error: unknown) => {
        if (isMounted) {
          setProblemGraphsByArea(null);
          setProblemGraphError(
            error instanceof Error ? error.message : '회차 통계를 불러오지 못했습니다.',
          );
        }
      });

    return () => {
      isMounted = false;
    };
  }, [childId, trainingSessionId]);

  return (
    <section className="overall-dashboard round-dashboard" aria-labelledby="latest-round-title">
      <header className="dashboard-header round-dashboard-header">
        <div className="dashboard-title-group">
          <Typography as="h1" className="dashboard-title" id="latest-round-title" variant="h1">
            일자 데이터
          </Typography>
        </div>
        <div className="round-dashboard-actions">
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
          <RoundDateNavigator
            calendarMarks={calendarMarks}
            month={calendarMonth}
            onMonthChange={onCalendarMonthChange}
            onSelect={onCalendarSelect}
            selectedDate={selectedDate}
          />
        </div>
      </header>

      <div className="round-dashboard-body">
        {isProblemGraphLoading ? (
          <AppCard className="round-data-empty">
            선택한 날짜의 회차 통계를 불러오고 있습니다.
          </AppCard>
        ) : null}

        {trainingSessionId === null && !isProblemGraphLoading ? (
          <AppCard className="round-data-empty">
            완료된 훈련 회차가 있는 날짜를 선택하면 회차 통계를 확인할 수 있습니다.
          </AppCard>
        ) : null}

        {hasLoadedProblemGraphs && !hasActiveRoundData ? (
          <AppCard className="round-data-empty">
            선택한 영역의 회차 통계 데이터가 부족합니다.
          </AppCard>
        ) : null}

        {problemGraphError ? (
          <AppCard className="round-data-empty">
            회차 통계를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.
          </AppCard>
        ) : null}

        {canShowRoundData ? (
          <div className="dashboard-content dashboard-content--round">
            <RoundScoreChartCard
              difficulty={latestDifficulty}
              roundStats={roundStats}
              selectedDate={selectedDate}
            />
            <WrongGameCard items={roundStats.wrongItems} />
          </div>
        ) : null}
      </div>

      <section className="round-analysis-section" aria-labelledby="round-analysis-title">
        <AppCard className="round-analysis-card">
          <div className="round-analysis-inner">
            <Typography as="h2" id="round-analysis-title" variant="h2">
              AI 분석 결과 확인하기
            </Typography>
            <Typography as="p" className="round-analysis-description" variant="muted">
              회차 결과, 반응 시간, 오답 패턴, 주의집중 신뢰도를 바탕으로 상담 보조 리포트를 생성합니다.
            </Typography>

            {isAiLoading || aiError || visibleProblemGraphError ? (
              <div className="round-analysis-notice">
                {isAiLoading ? (
                  <span>
                    {isAiReportGenerating
                      ? 'AI 리포트를 생성하는 중입니다. 완료되면 자동으로 표시됩니다.'
                      : 'AI 분석 불러오는 중'}
                  </span>
                ) : null}
                {aiError ? <span>{aiError}</span> : null}
                {visibleProblemGraphError ? <span>{visibleProblemGraphError}</span> : null}
              </div>
            ) : null}

            {isProblemGraphLoading ? (
              <div className="round-analysis-empty">
                선택한 날짜의 회차 통계를 불러오고 있습니다.
              </div>
            ) : null}

            {trainingSessionId === null && !isProblemGraphLoading ? (
              <div className="round-analysis-empty">
                완료된 훈련 회차가 있는 날짜를 선택하면 AI 분석 결과를 확인할 수 있습니다.
              </div>
            ) : null}

            {isAnalysisDataIncomplete ? (
              <div className="round-analysis-empty">
                선택한 회차의 영역별 통계가 부족해 AI 분석 결과를 표시할 수 없습니다.
              </div>
            ) : null}

            {isAiReportMissing ? (
              <div className="round-analysis-empty">
                선택한 회차의 AI 분석 결과가 아직 생성되지 않았습니다.
              </div>
            ) : null}

            {isAiReportGenerating ? (
              <div className="round-analysis-empty">
                AI 리포트를 생성하는 중입니다. 잠시 후 자동으로 결과가 표시됩니다.
              </div>
            ) : null}

            {aiError || problemGraphError ? (
              <div className="round-analysis-empty">
                AI 분석 결과를 표시할 수 없습니다. 데이터를 다시 불러온 뒤 확인해 주세요.
              </div>
            ) : null}

            {canShowAnalysisReport ? (
              <>
                <div className="round-analysis-overview">
                  <h3>{overallReport.title}</h3>
                  <p>{overallReport.detail}</p>
                  <strong>{overallReport.evidence}</strong>
                </div>

                <div className="round-analysis-grid" aria-label="AI 영역별 분석 결과">
                  {analysisAreaCards.map((item) => (
                    <div className="round-analysis-slot" key={item.title}>
                      <h3>{item.title}</h3>
                      <dl className="round-analysis-metrics">
                        {item.metrics.map((metric) => (
                          <div key={metric.label}>
                            <dt>{metric.label}</dt>
                            <dd>{metric.value}</dd>
                          </div>
                        ))}
                      </dl>
                      <p>{item.summary}</p>
                      <strong>{item.emphasis}</strong>
                      <small>{item.suggestion}</small>
                    </div>
                  ))}
                </div>
              </>
            ) : null}
          </div>
        </AppCard>
      </section>
    </section>
  );
}

type RoundDateNavigatorProps = {
  calendarMarks: TrainingCalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect: (date: Date) => boolean;
  selectedDate: Date;
};

function RoundDateNavigator({
  calendarMarks,
  month,
  onMonthChange,
  onSelect,
  selectedDate,
}: RoundDateNavigatorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const pickerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (!pickerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const handleDateSelect = (date: Date) => {
    const didNavigate = onSelect(date);

    if (didNavigate) {
      setIsOpen(false);
    }
  };

  return (
    <div className="round-date-picker" ref={pickerRef}>
      <button
        aria-expanded={isOpen}
        aria-label="일자 데이터 날짜 선택"
        className="round-calendar-trigger"
        onClick={() => setIsOpen((current) => !current)}
        type="button"
      >
        <CalendarDays aria-hidden="true" size={18} strokeWidth={2.4} />
      </button>

      {isOpen ? (
        <div className="round-date-popover" role="dialog" aria-label="일자 데이터 날짜 선택 캘린더">
          <Calendar
            className="round-date-calendar"
            markedDates={calendarMarks}
            month={month}
            onMonthChange={onMonthChange}
            onSelect={handleDateSelect}
            selected={selectedDate}
          />
          <p className="round-date-popover__hint">
            센터 완료 또는 숙제 완료 날짜만 일자 데이터로 이동할 수 있어요.
          </p>
        </div>
      ) : null}
    </div>
  );
}

function toRoundGameStats(
  attentionGraph: TrainingSessionProblemGraphResponse,
  reactionGraph: TrainingSessionProblemGraphResponse,
  areaId: AreaId,
): RoundGameStats {
  const mergedGames = mergeProblemGraphGames(attentionGraph, reactionGraph);
  const allPoints = mergedGames.flatMap((game) => game.points);
  const primaryGame = mergedGames[0];
  const areaLabel = areaTabs.find((area) => area.id === areaId)?.label ?? '영역';
  const averageAttention = average(
    allPoints.map((point) => point.attentionScore).filter(isNumber),
  );
  const averageReaction = average(
    allPoints.map((point) => point.reactionMs).filter(isNumber),
  );
  const pointCount = allPoints.length;

  return {
    averageScore: averageAttention ?? 0,
    completionRate: pointCount > 0 ? 100 : 0,
    focusScore: averageAttention ?? 0,
    game: primaryGame?.gameName ?? '선택 회차',
    insight: buildSessionInsight(averageAttention, averageReaction, pointCount),
    summaryPrimaryLabel: '평균 집중도',
    summaryPrimaryValue:
      averageAttention === null ? '데이터 없음' : `${formatScore(averageAttention)}점`,
    summarySecondaryLabel: '문항 수',
    summarySecondaryValue: `${pointCount}개`,
    trend: allPoints.map((point) => ({
      attentionScore: Math.round(point.attentionScore ?? 0),
      correctRate: typeof point.isCorrect === 'boolean'
        ? point.isCorrect
          ? 100
          : 0
        : Math.round(point.attentionScore ?? 0),
      problem: String(point.orderNo),
      reactionMs: point.reactionMs,
      reactionSeconds: point.reactionMs === null ? null : point.reactionMs / 1000,
    })),
    wrongItems: buildWrongItems(mergedGames, areaId, areaLabel, averageAttention),
  };
}

function buildSessionInsight(
  averageAttention: number | null,
  averageReaction: number | null,
  pointCount: number,
) {
  if (averageAttention === null && averageReaction === null) {
    return '선택한 회차의 문항별 그래프 데이터가 아직 부족합니다.';
  }

  return `선택한 회차에서 총 ${pointCount}개 문항을 기록했고 평균 집중도 ${formatScore(
    averageAttention,
  )}점, 평균 반응속도 ${formatReactionMs(averageReaction)}입니다.`;
}

function buildWrongItems(
  games: ReturnType<typeof mergeProblemGraphGames>,
  areaId: AreaId,
  areaLabel: string,
  averageAttention: number | null,
): readonly WrongGameItem[] {
  return (games.length > 0 ? games : [{ gameName: '선택 회차', points: [] }]).map((game) => ({
    answers: game.points.map((point) => ({
      attentionScore: point.attentionScore,
      durationMs: point.durationMs,
      isCorrect: point.isCorrect ?? undefined,
      problem: point.problemId === null ? undefined : `문제 ID ${point.problemId}`,
      problemId: point.problemId,
      problemNumber: point.orderNo,
      problemResultId: point.problemResultId,
      reactionMs: point.reactionMs,
      submittedAt: point.submittedAt,
    })),
    area: areaLabel,
    areaId,
    correctRateScore: `집중도 ${formatScore(averageAttention)}점`,
    game: game.gameName,
    type: 'answer',
  }));
}

function mergeProblemGraphGames(
  attentionGraph: TrainingSessionProblemGraphResponse,
  reactionGraph: TrainingSessionProblemGraphResponse,
) {
  return attentionGraph.games.map((attentionGame) => {
    const reactionGame = reactionGraph.games.find(
      (item) => item.sessionGameId === attentionGame.sessionGameId,
    );

    return {
      ...attentionGame,
      points: attentionGame.points.map((attentionPoint) => ({
        attentionScore: attentionPoint.score,
        durationMs: attentionPoint.durationMs,
        isCorrect: attentionPoint.isCorrect,
        orderNo: attentionPoint.orderNo ?? 0,
        problemId: attentionPoint.problemId,
        problemResultId: attentionPoint.problemResultId,
        reactionMs: findReactionPointScore(reactionGame?.points ?? [], attentionPoint),
        submittedAt: attentionPoint.submittedAt,
      })),
    };
  });
}

function findReactionPointScore(
  reactionPoints: TrainingSessionProblemGraphPoint[],
  attentionPoint: TrainingSessionProblemGraphPoint,
) {
  const matchedPoint = reactionPoints.find(
    (point) =>
      point.problemResultId === attentionPoint.problemResultId ||
      point.orderNo === attentionPoint.orderNo,
  );

  return matchedPoint?.score ?? null;
}

function average(values: number[]) {
  if (values.length === 0) {
    return null;
  }

  return values.reduce((sum, value) => sum + value, 0) / values.length;
}

function isNumber(value: number | null | undefined): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function formatScore(value: number | null | undefined) {
  return Math.round(value ?? 0);
}

function formatReactionMs(value: number | null | undefined) {
  return value == null ? '데이터 없음' : `${formatSeconds(value / 1000)}초`;
}

function convertMillisecondsText(value: string) {
  return value.replace(/(\d+(?:\.\d+)?)\s*ms\b/gi, (_, rawValue: string) => {
    const milliseconds = Number(rawValue);

    if (!Number.isFinite(milliseconds)) {
      return `${rawValue}ms`;
    }

    return `${formatSeconds(milliseconds / 1000)}초`;
  });
}

function formatSeconds(value: number) {
  if (!Number.isFinite(value)) {
    return '0초';
  }

  const rounded = value >= 10 ? value.toFixed(1) : value.toFixed(1);

  return rounded.replace(/\.0$/, '');
}

function formatTimestamp(value: string | null | undefined) {
  if (!value) {
    return '-';
  }

  return value.replace('T', ' ').slice(0, 16);
}
