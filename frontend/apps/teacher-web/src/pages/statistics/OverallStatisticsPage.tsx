import { Suspense, lazy } from 'react';

import './OverallStatisticsPage.css';
import './ui/StatisticsDashboard.css';
import { StatisticsSidebar } from './ui/StatisticsSidebar';

import { NextDifficultyPlanner } from '@/features/difficulty-planner';
import { useChildManagement } from '@/features/student-mgmt';
import { Typography } from '@/shared/ui';
import {
  Tabs,
  TabsContent,
} from '@/shared/ui/primitives/tabs';
import { AiAssistantChat } from '@/widgets/ai-assistant-chat';
import { AreaNavigation, useStatisticsDashboard } from '@/widgets/statistics-dashboard';
import { TrainingCalendarCard } from '@/widgets/training-calendar';

const AreaDetailCharts = lazy(() =>
  import('@/widgets/statistics-dashboard').then((module) => ({
    default: module.AreaDetailCharts,
  })),
);
const ChildListPage = lazy(() =>
  import('@/widgets/child-list').then((module) => ({ default: module.ChildListPage })),
);
const LearningOverviewCard = lazy(() =>
  import('@/widgets/statistics-dashboard').then((module) => ({
    default: module.LearningOverviewCard,
  })),
);
const LearningRecordChart = lazy(() =>
  import('@/widgets/statistics-dashboard').then((module) => ({
    default: module.LearningRecordChart,
  })),
);
const RoundStatisticsDashboard = lazy(() =>
  import('@/widgets/statistics-dashboard').then((module) => ({
    default: module.RoundStatisticsDashboard,
  })),
);

type OverallStatisticsPageProps = {
  onBackToLogin: () => void;
};

function StatisticsPanelFallback() {
  return (
    <div aria-busy="true" className="statistics-panel" role="status">
      로딩 중...
    </div>
  );
}

export function OverallStatisticsPage({ onBackToLogin }: OverallStatisticsPageProps) {
  const childManagement = useChildManagement();
  const statisticsDashboard = useStatisticsDashboard(childManagement.selectedChildApiId);

  if (childManagement.isChildListOpen) {
    return (
      <Suspense fallback={<StatisticsPanelFallback />}>
        <ChildListPage {...childManagement.childListProps} />
      </Suspense>
    );
  }

  return (
    <main className="overall-page">
      <Tabs
        className={`statistics-tabs${statisticsDashboard.isNavbarCollapsed ? ' is-collapsed' : ''}`}
        onValueChange={statisticsDashboard.onStatisticsTabChange}
        orientation="vertical"
        value={statisticsDashboard.activeStatisticsTab}
      >
        <StatisticsSidebar
          isCollapsed={statisticsDashboard.isNavbarCollapsed}
          onBackToLogin={onBackToLogin}
          onOpenChildList={childManagement.openChildList}
          onToggleCollapsed={statisticsDashboard.onToggleNavbar}
        />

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
                <NextDifficultyPlanner {...statisticsDashboard.difficultyPlannerProps} />
                <TrainingCalendarCard {...statisticsDashboard.calendarProps} />
              </div>

              <AreaNavigation
                activeArea={statisticsDashboard.activeArea}
                onAreaChange={statisticsDashboard.onAreaChange}
              />
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="overall">
            <section className="overall-dashboard" aria-labelledby="dashboard-title">
              <header className="dashboard-header">
                <div className="dashboard-title-group">
                  <Typography as="h1" className="dashboard-title" id="dashboard-title" variant="h1">
                    <span className="dashboard-child-name">
                      {childManagement.selectedChildName}
                    </span>{' '}
                    아동의 학습 현황
                  </Typography>
                </div>
              </header>

              <div className="dashboard-content">
                <Suspense fallback={<StatisticsPanelFallback />}>
                  <LearningOverviewCard {...statisticsDashboard.learningOverviewProps} />
                </Suspense>
                <TrainingCalendarCard {...statisticsDashboard.calendarProps} />
              </div>

              {childManagement.selectedChildApiId !== null && (
                <AiAssistantChat
                  childId={childManagement.selectedChildApiId}
                  childName={childManagement.selectedChildName}
                />
              )}

              <AreaNavigation
                activeArea={statisticsDashboard.activeArea}
                onAreaChange={statisticsDashboard.onAreaChange}
              />
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="records">
            <section className="overall-dashboard" aria-labelledby="records-title">
              <header className="dashboard-header">
                <div className="dashboard-title-group">
                  <Typography as="h1" className="dashboard-title" id="records-title" variant="h1">
                    <span className="dashboard-child-name">
                      {childManagement.selectedChildName}
                    </span>{' '}
                    아동의 학습 기록
                  </Typography>
                </div>
              </header>

              <div className="dashboard-content dashboard-content--single">
                <Suspense fallback={<StatisticsPanelFallback />}>
                  <LearningRecordChart {...statisticsDashboard.learningRecordProps} />
                </Suspense>
              </div>
            </section>
          </TabsContent>

          <TabsContent className="statistics-panel" value="latest-round">
            <Suspense fallback={<StatisticsPanelFallback />}>
              <RoundStatisticsDashboard {...statisticsDashboard.latestRoundProps} />
            </Suspense>
          </TabsContent>

          <TabsContent className="statistics-panel" value="cumulative">
            <Suspense fallback={<StatisticsPanelFallback />}>
              <AreaDetailCharts
                areaId={statisticsDashboard.activeArea}
                childId={childManagement.selectedChildApiId}
                onBack={statisticsDashboard.onCloseAreaDetail}
              />
            </Suspense>
          </TabsContent>
        </div>
      </Tabs>
    </main>
  );
}
