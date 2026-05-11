import { ArrowLeft } from 'lucide-react';
import { useMemo, useState } from 'react';


import { areaTabs } from '../model/navigation';

import {
  aiAnalysisSpecItems,
  buildRoundGameStats,
  type AreaId,
  type RoundGameStats,
  type WrongGameItem,
} from '@/entities/statistics';
import type { AiAnalysisDashboard, AiReportItem } from '@/features/ai-analysis';
import {
  type DifficultySettingState,
} from '@/features/difficulty-planner';
import { formatCompactDate } from '@/shared/lib/date';
import { Card as AppCard, Typography } from '@/shared/ui';
import { ChartLineMultiple } from '@/shared/ui/chart-line-multiple';
import type { ChartLineDataKey } from '@/shared/ui/chart-line-multiple';
import { Badge } from '@/shared/ui/primitives/badge';
import { Button as ShadButton } from '@/shared/ui/primitives/button';
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/shared/ui/primitives/card';
import type { ChartConfig } from '@/shared/ui/primitives/chart';
import { ScrollArea } from '@/shared/ui/primitives/scroll-area';
import {
  ToggleGroup,
  ToggleGroupItem,
} from '@/shared/ui/primitives/toggle-group';


import './RoundStatisticsDashboard.css';

const roundScoreChartConfig = {
  attentionScore: {
    color: 'var(--chart-1)',
    label: '집중도',
  },
  reactionSpeed: {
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

function getQualityLabel(level?: string) {
  switch (level) {
    case 'reliable':
      return '신뢰 가능';
    case 'caution':
      return '해석 주의';
    case 'low_confidence':
      return '신뢰 낮음';
    default:
      return '분석 대기';
  }
}

function getQualityBadgeClass(level?: string) {
  switch (level) {
    case 'reliable':
      return 'ai-quality-badge ai-quality-badge--reliable';
    case 'caution':
      return 'ai-quality-badge ai-quality-badge--caution';
    case 'low_confidence':
      return 'ai-quality-badge ai-quality-badge--low';
    default:
      return 'ai-quality-badge';
  }
}

function getReportCards(analysis: AiAnalysisDashboard | null): AiReportItem[] {
  if (!analysis?.report) {
    return aiReportFallbackItems;
  }

  return [
    {
      detail: analysis.report.overallSummary,
      evidence: analysis.report.facts[0] ?? 'AI report',
      title: '하루 총평',
    },
    analysis.report.strengths[0] ?? aiReportFallbackItems[1],
    analysis.report.repeatedMistakes[0] ?? aiReportFallbackItems[2],
    analysis.report.nextSessionSuggestion[0] ?? aiReportFallbackItems[3],
  ];
}

function getAverageScore(roundStats: RoundGameStats, dataKey: ChartLineDataKey) {
  const total = roundStats.trend.reduce((sum, item) => sum + (item[dataKey] ?? 0), 0);

  return Math.round(total / roundStats.trend.length);
}

type RoundScoreChartCardProps = {
  difficulty: string;
  roundStats: RoundGameStats;
  selectedDate: Date;
};

function RoundScoreChartCard({ difficulty, roundStats, selectedDate }: RoundScoreChartCardProps) {
  const [chartMode, setChartMode] = useState<RoundChartMode>('both');
  const seriesKeys: ChartLineDataKey[] =
    chartMode === 'attention'
      ? ['attentionScore']
      : chartMode === 'reaction'
        ? ['reactionSpeed']
        : ['attentionScore', 'reactionSpeed'];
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
        ? `${getAverageScore(roundStats, 'reactionSpeed')}점`
        : `집중 ${getAverageScore(roundStats, 'attentionScore')}점 · 반응 ${getAverageScore(roundStats, 'reactionSpeed')}점`;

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
          <Badge className="round-score-badge" variant="outline">
            {scoreLabel}
          </Badge>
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
            <span>정오답률</span>
            <strong>{roundStats.averageScore}점</strong>
          </div>
          <div>
            <span>완료율</span>
            <strong>{roundStats.completionRate}%</strong>
          </div>
          <p>{roundStats.insight}</p>
        </div>
        <div className="round-chart-panel">
          <ChartLineMultiple
            className="round-trend-chart"
            config={roundScoreChartConfig}
            data={roundStats.trend}
            seriesKeys={seriesKeys}
            xAxisFormatter={(value) => `${value}번`}
          />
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
            <Badge
              className={`wrong-game-result-badge ${
                answer.isCorrect ? 'is-correct' : 'is-wrong'
              }`}
              variant="outline"
            >
              {answer.isCorrect ? '정답' : '오답'}
            </Badge>
          </div>
          <dl className="wrong-game-answer-grid" aria-label={`${answer.problemNumber}번 문항 정보`}>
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

      <ScrollArea className="wrong-game-scroll">
        <div className="wrong-game-list" aria-label={`${title} 문제별 풀이`}>
          {items.map((item, index) => (
            <WrongGameEntry item={item} key={`${item.areaId}-${item.game}-${index}`} />
          ))}
        </div>
      </ScrollArea>
    </AppCard>
  );
}

type RoundStatisticsDashboardProps = {
  aiAnalysis: AiAnalysisDashboard | null;
  aiError: string;
  difficultySettings: DifficultySettingState;
  isAiLoading: boolean;
  onBack: () => void;
  selectedDate: Date;
};

export function RoundStatisticsDashboard({
  aiAnalysis,
  aiError,
  difficultySettings,
  isAiLoading,
  onBack,
  selectedDate,
}: RoundStatisticsDashboardProps) {
  const [activeRoundArea, setActiveRoundArea] = useState<AreaId>(areaTabs[0].id);
  const attentionQuality = aiAnalysis?.attentionQuality;
  const reportCards = getReportCards(aiAnalysis);
  const activeGame = difficultySettings[activeRoundArea].game;
  const activeDifficulty = difficultySettings[activeRoundArea].difficulty;
  const roundStats = useMemo(
    () => buildRoundGameStats(activeRoundArea, activeGame, activeDifficulty),
    [activeDifficulty, activeGame, activeRoundArea],
  );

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
          <RoundScoreChartCard
            difficulty={activeDifficulty}
            roundStats={roundStats}
            selectedDate={selectedDate}
          />
          <WrongGameCard items={roundStats.wrongItems} />
        </div>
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

            <div className="round-analysis-status">
              <span className={getQualityBadgeClass(attentionQuality?.qualityLevel)}>
                {isAiLoading ? 'AI 분석 불러오는 중' : getQualityLabel(attentionQuality?.qualityLevel)}
              </span>
              {attentionQuality ? <span>측정 신뢰도 {attentionQuality.qualityScore}점</span> : null}
              {aiError ? <span className="round-analysis-error">{aiError}</span> : null}
            </div>

            <div className="round-analysis-grid" aria-label="AI 분석 결과 규격">
              {reportCards.map((item) => (
                <div className="round-analysis-slot round-analysis-slot--filled" key={item.title}>
                  <span>{item.title}</span>
                  <p>{item.detail}</p>
                  <small>{item.evidence}</small>
                </div>
              ))}
            </div>
          </div>
        </AppCard>
      </section>
    </section>
  );
}
