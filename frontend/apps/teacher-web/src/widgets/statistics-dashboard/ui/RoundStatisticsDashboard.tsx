import { ArrowLeft } from 'lucide-react';
import { useState } from 'react';


import { areaTabs } from '../model/navigation';

import {
  aiAnalysisSpecItems,
  roundScoreTrendData,
  wrongGameItems,
  type AreaId,
} from '@/entities/statistics';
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
