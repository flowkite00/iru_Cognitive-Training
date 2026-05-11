import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useMemo, useState } from 'react';
import {
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
} from 'recharts';

import { areaMetaById } from '../model/navigation';

import {
  clampRadarScore,
  type AreaId,
  type LearningRecordDatum,
  radarMaxScore,
  type LearningRadarDatum,
} from '@/entities/statistics';
import {
  difficultyGameOptions,
  getDifficultyMeterWidth,
  getGameDifficulty,
  type DifficultySettingState,
} from '@/features/difficulty-planner';
import { Typography } from '@/shared/ui';
import { Button as ShadButton } from '@/shared/ui/primitives/button';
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
  records: LearningRecordDatum[];
  settings: DifficultySettingState;
};

function formatRecentGameDate(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');

  return `${year}.${month}.${day}`;
}

function normalizeGameName(value: string) {
  return value
    .replace(/게임|하기|의|점진적|순방향|역방향/g, '')
    .replace(/[&/\s]/g, '')
    .toLowerCase();
}

function isSameGameName(left: string, right: string) {
  const normalizedLeft = normalizeGameName(left);
  const normalizedRight = normalizeGameName(right);

  return (
    normalizedLeft === normalizedRight ||
    normalizedLeft.includes(normalizedRight) ||
    normalizedRight.includes(normalizedLeft)
  );
}

function getEndOfToday(date = new Date()) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate(), 23, 59, 59, 999);
}

function findLatestCompletedGame(records: LearningRecordDatum[], areaId: AreaId) {
  const endOfToday = getEndOfToday();

  return records.reduce<{ date: Date; gameName: string; stage: number } | null>(
    (latestGame, record) => {
      if (record.type === 'inProgress' || record.date > endOfToday) {
        return latestGame;
      }

      const [completedGame] = record.games[areaId];

      if (!completedGame) {
        return latestGame;
      }

      if (!latestGame || record.date > latestGame.date) {
        return {
          date: record.date,
          gameName: completedGame.gameName,
          stage: completedGame.stage,
        };
      }

      return latestGame;
    },
    null,
  );
}

function LearningDifficultySummary({
  records,
  settings,
}: {
  records: LearningRecordDatum[];
  settings: DifficultySettingState;
}) {
  return (
    <div className="learning-difficulty-summary">
      <div className="learning-difficulty-summary__header">
        <span className="learning-difficulty-summary__eyebrow">현재 난이도</span>
        <h2>영역별 게임 진행 단계</h2>
      </div>

      <div className="learning-difficulty-grid">
        {difficultyGameOptions.map((item) => {
          const areaMeta = areaMetaById[item.id];
          const latestCompletedGame = findLatestCompletedGame(records, item.id);
          const latestCompletedOptionIndex = latestCompletedGame
            ? item.games.findIndex((game) => isSameGameName(game, latestCompletedGame.gameName))
            : -1;
          const latestCompletedOptionGame =
            latestCompletedOptionIndex >= 0
              ? item.games[latestCompletedOptionIndex]
              : latestCompletedGame?.gameName;
          const orderedGames = [
            ...(latestCompletedGame && latestCompletedOptionGame
              ? [
                  {
                    date: latestCompletedGame.date,
                    game: latestCompletedGame.gameName,
                    optionGame: latestCompletedOptionGame,
                    optionIndex: latestCompletedOptionIndex >= 0 ? latestCompletedOptionIndex : 0,
                    stage: `${latestCompletedGame.stage}단계`,
                    type: 'latest' as const,
                  },
                ]
              : []),
            ...item.games
              .map((game, gameIndex) => ({
                game,
                optionGame: game,
                optionIndex: gameIndex,
                type: 'option' as const,
              }))
              .filter(
                ({ game }) =>
                  !latestCompletedGame || !isSameGameName(game, latestCompletedGame.gameName),
              ),
          ];

          return (
            <section className="learning-difficulty-area" key={item.id}>
              <div className="learning-difficulty-area__header">
                <span className="learning-difficulty-area__icon">
                  <FontAwesomeIcon aria-hidden="true" icon={areaMeta.icon} />
                </span>
                <h3>{item.areaLabel}</h3>
              </div>

              <div className="learning-difficulty-games">
                {orderedGames.map((gameItem) => {
                  const difficulty =
                    gameItem.type === 'latest'
                      ? gameItem.stage
                      : getGameDifficulty(
                          item.id,
                          gameItem.optionGame,
                          gameItem.optionIndex,
                          settings,
                        );
                  const isLatest = gameItem.type === 'latest';

                  return (
                    <div
                      className={`learning-difficulty-game${isLatest ? ' is-latest' : ''}`}
                      key={`${item.id}-${gameItem.game}`}
                    >
                      <div className="learning-difficulty-game__label">
                        <span>{gameItem.game}</span>
                        {isLatest ? (
                          <em>{formatRecentGameDate(gameItem.date)}</em>
                        ) : null}
                      </div>
                      <div
                        aria-label={`${gameItem.game} ${difficulty}`}
                        className="learning-difficulty-meter"
                      >
                        <span style={{ width: getDifficultyMeterWidth(difficulty) }} />
                      </div>
                      <strong>{difficulty}</strong>
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
      </div>
    </div>
  );
}

export function LearningOverviewCard({ data, records, settings }: LearningOverviewCardProps) {
  const [activeView, setActiveView] = useState<'radar' | 'difficulty'>('radar');
  const chartData = useMemo(
    () => data.map((item) => ({ ...item, score: clampRadarScore(item.score) })),
    [data],
  );
  const isShowingDifficulty = activeView === 'difficulty';
  const toggleLearningView = () => {
    setActiveView((current) => (current === 'radar' ? 'difficulty' : 'radar'));
  };

  return (
    <Card
      aria-label={isShowingDifficulty ? '영역별 현재 난이도' : '영역별 레이더 차트'}
      className={`model-card learning-overview-card${isShowingDifficulty ? ' is-showing-difficulty' : ''}`}
    >
      <ShadButton
        aria-label={isShowingDifficulty ? '레이더 차트 보기' : '현재 난이도 보기'}
        aria-pressed={isShowingDifficulty}
        className="learning-overview-tab"
        onClick={toggleLearningView}
        size="icon"
        title={isShowingDifficulty ? '레이더 차트 보기' : '현재 난이도 보기'}
        type="button"
        variant="outline"
      >
        {isShowingDifficulty ? (
          <ChevronLeft aria-hidden="true" />
        ) : (
          <ChevronRight aria-hidden="true" />
        )}
      </ShadButton>

      <CardContent className="learning-overview-content">
        <div className="learning-overview-viewport">
          <div className="learning-overview-track">
            <section
              aria-hidden={isShowingDifficulty}
              className="learning-overview-panel learning-overview-panel--radar"
            >
              {chartData.length === 0 ? (
                <Typography as="div" className="radar-empty" variant="muted">
                  표시할 학습 데이터가 없습니다.
                </Typography>
              ) : (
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
              )}
            </section>

            <section
              aria-hidden={!isShowingDifficulty}
              className="learning-overview-panel learning-overview-panel--difficulty"
            >
              <LearningDifficultySummary records={records} settings={settings} />
            </section>
          </div>
        </div>
      </CardContent>
    </Card>
  );
}
