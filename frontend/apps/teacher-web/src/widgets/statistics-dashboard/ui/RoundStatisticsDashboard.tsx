import { ArrowLeft } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';


import { areaTabs } from '../model/navigation';

import {
  aiAnalysisSpecItems,
  buildRoundGameStats,
  type AreaId,
  type RoundGameStats,
} from '@/entities/statistics';
import type { AiAnalysisDashboard, AiReportItem } from '@/features/ai-analysis';
import {
  difficultyGameOptions,
  getDifficultyMeterWidth,
  getGameDifficulty,
  type DifficultySettingId,
  type DifficultySettingState,
} from '@/features/difficulty-planner';
import { formatCompactDate } from '@/shared/lib/date';
import { Card as AppCard, Typography } from '@/shared/ui';
import { ChartLineMultiple } from '@/shared/ui/chart-line-multiple';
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
import {
  Item,
  ItemActions,
  ItemContent,
  ItemDescription,
  ItemGroup,
  ItemHeader,
  ItemTitle,
} from '@/shared/ui/primitives/item';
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
  correctRate: {
    color: 'var(--chart-2)',
    label: '정답률',
  },
} satisfies ChartConfig;

const aiReportFallbackItems: AiReportItem[] = aiAnalysisSpecItems.map((item) => ({
  detail: 'AI 분석 API가 연결되면 이 영역에 상담사용 분석이 표시됩니다.',
  evidence: 'pending',
  title: item,
}));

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

type RoundScoreChartCardProps = {
  difficulty: string;
  roundStats: RoundGameStats;
  selectedDate: Date;
};

function RoundScoreChartCard({ difficulty, roundStats, selectedDate }: RoundScoreChartCardProps) {
  return (
    <Card className="model-card round-stat-card" aria-label="회차 통계 그래프">
      <CardHeader className="round-stat-header">
        <div className="round-stat-heading">
          <CardDescription className="round-card-eyebrow">
            {formatCompactDate(selectedDate)} · {roundStats.game} · {difficulty}
          </CardDescription>
          <CardTitle className="round-card-title">문항별 정오답률 점수</CardTitle>
        </div>
        <CardAction>
          <Badge className="round-score-badge" variant="outline">
            {roundStats.averageScore}점
          </Badge>
        </CardAction>
      </CardHeader>
      <CardContent className="round-stat-content">
        <div className="round-stat-summary">
          <div>
            <span>완료율</span>
            <strong>{roundStats.completionRate}%</strong>
          </div>
          <div>
            <span>집중 유지</span>
            <strong>{roundStats.focusScore}점</strong>
          </div>
          <p>{roundStats.insight}</p>
        </div>
        <div className="round-chart-panel">
          <ChartLineMultiple
            className="round-trend-chart"
            config={roundScoreChartConfig}
            data={roundStats.trend}
            xAxisFormatter={(value) => `${value}번`}
          />
        </div>
      </CardContent>
    </Card>
  );
}

function WrongGameCard({ items }: { items: RoundGameStats['wrongItems'] }) {
  return (
    <AppCard aria-label="오답 게임" className="wrong-game-card">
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
          {items.length}개
        </Badge>
      </div>

      <ScrollArea className="wrong-game-scroll">
        <ItemGroup className="wrong-game-list">
          {items.map((item) => (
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

type RoundGameDifficultyPanelProps = {
  activeArea: DifficultySettingId;
  activeGame: string;
  onGameChange: (game: string) => void;
  settings: DifficultySettingState;
};

function RoundGameDifficultyPanel({
  activeArea,
  activeGame,
  onGameChange,
  settings,
}: RoundGameDifficultyPanelProps) {
  const areaOption = difficultyGameOptions.find((item) => item.id === activeArea);

  if (!areaOption) {
    return null;
  }

  return (
    <div className="round-game-difficulty-panel" aria-label="게임별 난이도">
      {areaOption.games.map((game, gameIndex) => {
        const difficulty = getGameDifficulty(activeArea, game, gameIndex, settings);
        const isActive = activeGame === game;

        return (
          <button
            aria-pressed={isActive}
            className={`round-game-chip${isActive ? ' is-active' : ''}`}
            key={game}
            onClick={() => onGameChange(game)}
            type="button"
          >
            <span>{game}</span>
            <strong>{difficulty}</strong>
            <i aria-hidden="true">
              <b style={{ width: getDifficultyMeterWidth(difficulty) }} />
            </i>
          </button>
        );
      })}
    </div>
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
  const [activeGame, setActiveGame] = useState(difficultySettings[areaTabs[0].id].game);
  const attentionQuality = aiAnalysis?.attentionQuality;
  const reportCards = getReportCards(aiAnalysis);
  const activeAreaOption = difficultyGameOptions.find((item) => item.id === activeRoundArea);
  const activeDifficulty =
    activeGame === difficultySettings[activeRoundArea].game
      ? difficultySettings[activeRoundArea].difficulty
      : getGameDifficulty(
          activeRoundArea,
          activeGame,
          activeAreaOption?.games.findIndex((game) => game === activeGame) ?? 0,
          difficultySettings,
        );
  const roundStats = useMemo(
    () => buildRoundGameStats(activeRoundArea, activeGame, activeDifficulty),
    [activeDifficulty, activeGame, activeRoundArea],
  );

  useEffect(() => {
    setActiveGame(difficultySettings[activeRoundArea].game);
  }, [activeRoundArea, difficultySettings]);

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

        <RoundGameDifficultyPanel
          activeArea={activeRoundArea}
          activeGame={activeGame}
          onGameChange={setActiveGame}
          settings={difficultySettings}
        />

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
