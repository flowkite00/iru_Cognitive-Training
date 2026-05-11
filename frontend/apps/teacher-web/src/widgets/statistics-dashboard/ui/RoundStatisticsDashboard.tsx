import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';


import { areaTabs } from '../model/navigation';

import {
  aiAnalysisSpecItems,
  roundScoreTrendData,
  wrongGameItemByArea,
  type AreaId,
  type WrongGameItem,
} from '@/entities/statistics';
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
import {
  Item,
  ItemActions,
  ItemContent,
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
  reactionSpeed: {
    color: 'var(--chart-2)',
    label: '반응속도',
  },
} satisfies ChartConfig;

type RoundChartMode = 'attention' | 'both' | 'reaction';

const roundChartModeOptions: { label: string; value: RoundChartMode }[] = [
  { label: '같이 보기', value: 'both' },
  { label: '집중도', value: 'attention' },
  { label: '반응속도', value: 'reaction' },
];

function getAverageScore(dataKey: ChartLineDataKey) {
  const total = roundScoreTrendData.reduce((sum, item) => sum + (item[dataKey] ?? 0), 0);

  return Math.round(total / roundScoreTrendData.length);
}

type RoundScoreChartCardProps = {
  selectedDate: Date;
};

function RoundScoreChartCard({ selectedDate }: RoundScoreChartCardProps) {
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
      ? `${getAverageScore('attentionScore')}점`
      : chartMode === 'reaction'
        ? `${getAverageScore('reactionSpeed')}점`
        : `집중 ${getAverageScore('attentionScore')}점 · 반응 ${getAverageScore('reactionSpeed')}점`;

  return (
    <Card className="model-card round-stat-card" aria-label="회차 통계 그래프">
      <CardHeader className="round-stat-header">
        <div className="round-stat-heading">
          <CardDescription className="round-card-eyebrow">
            {formatCompactDate(selectedDate)}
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
        <div className="round-chart-panel">
          <ChartLineMultiple
            className="round-trend-chart"
            config={roundScoreChartConfig}
            data={roundScoreTrendData}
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

  return (
    <dl className="wrong-game-answer-grid" aria-label={`${item.game} 오답 정보`}>
      <div className={item.isCorrect ? 'is-correct' : 'is-wrong'}>
        <dt>정오답 여부</dt>
        <dd>{item.isCorrect ? '정답' : '오답'}</dd>
      </div>
      <div>
        <dt>문제</dt>
        <dd>{item.problem}</dd>
      </div>
      <div>
        <dt>아이가 고른 것</dt>
        <dd>{item.childAnswer}</dd>
      </div>
      <div>
        <dt>정답</dt>
        <dd>{item.correctAnswer}</dd>
      </div>
    </dl>
  );
}

type WrongGameCardProps = {
  activeArea: AreaId;
};

function WrongGameCard({ activeArea }: WrongGameCardProps) {
  const item = wrongGameItemByArea[activeArea];

  return (
    <AppCard aria-label="오답 게임" className="wrong-game-card">
      <div className="wrong-game-header">
        <div>
          <Typography as="p" className="round-card-eyebrow" variant="small">
            오답게임
          </Typography>
          <Typography as="h2" className="round-card-title" variant="h2">
            {item.area} 게임 풀이
          </Typography>
        </div>
        <Badge className="wrong-game-count" variant="outline">
          정오답률 점수
        </Badge>
      </div>

      <ScrollArea className="wrong-game-scroll">
        <ItemGroup className="wrong-game-list">
          <Item className="wrong-game-item" key={item.areaId} variant="outline">
            <ItemContent className="wrong-game-item__content">
              <ItemHeader className="wrong-game-item__topline">
                <Badge className="wrong-game-area" variant="secondary">
                  {item.area}
                </Badge>
              </ItemHeader>
              <ItemTitle className="wrong-game-title">{item.game}</ItemTitle>
              <WrongGameDetail item={item} />
            </ItemContent>
            <ItemActions className="wrong-game-actions">
              <Badge className="wrong-game-score" variant="outline">
                {item.correctRateScore}
              </Badge>
            </ItemActions>
          </Item>
        </ItemGroup>
      </ScrollArea>
    </AppCard>
  );
}

type RoundStatisticsDashboardProps = {
  onBack: () => void;
  selectedDate: Date;
};

export function RoundStatisticsDashboard({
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
          <WrongGameCard activeArea={activeRoundArea} />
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
