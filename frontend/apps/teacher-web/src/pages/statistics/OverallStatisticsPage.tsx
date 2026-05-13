import { ChevronDown, LogOut } from 'lucide-react';
import { Suspense, lazy, useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';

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
  profileName: string;
};

function StatisticsPanelFallback() {
  return (
    <div aria-busy="true" className="statistics-panel" role="status">
      로딩 중...
    </div>
  );
}

function getProfileInitial(profileName: string) {
  return profileName.trim().charAt(0).toUpperCase() || 'U';
}

export function OverallStatisticsPage({
  onBackToLogin,
  profileName,
}: OverallStatisticsPageProps) {
  const childManagement = useChildManagement();
  const statisticsDashboard = useStatisticsDashboard(childManagement.selectedChildApiId);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const openChildDashboard = (childId: string) => {
    childManagement.childListProps.onOpenDashboard(childId);
    statisticsDashboard.onStatisticsTabChange('overall');
  };

  useEffect(() => {
    if (!isProfileMenuOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        profileMenuRef.current &&
        event.target instanceof Node &&
        !profileMenuRef.current.contains(event.target)
      ) {
        setIsProfileMenuOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsProfileMenuOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isProfileMenuOpen]);

  const handlePanelClick = (event: MouseEvent<HTMLDivElement>) => {
    const target = event.target;

    if (!(target instanceof HTMLElement)) {
      return;
    }

    const dashboardButton = target.closest<HTMLButtonElement>('[data-child-dashboard-id]');
    const childId = dashboardButton?.dataset.childDashboardId;

    if (!childId) {
      return;
    }

    openChildDashboard(childId);
  };

  const handleLogout = () => {
    setIsProfileMenuOpen(false);
    onBackToLogin();
  };

  return (
    <main className="overall-page">
      <header className="statistics-app-header">
        <div className="statistics-app-brand" aria-label="E-roun">
          <span className="statistics-app-brand__mark">E</span>
          <span className="statistics-app-brand__name">E-roun</span>
        </div>

        <div className="statistics-app-profile-menu" ref={profileMenuRef}>
          <button
            aria-expanded={isProfileMenuOpen}
            aria-haspopup="menu"
            aria-label={`${profileName} 계정 메뉴`}
            className="statistics-app-profile"
            onClick={() => setIsProfileMenuOpen((current) => !current)}
            type="button"
          >
            <span className="statistics-app-profile__avatar" aria-hidden="true">
              {getProfileInitial(profileName)}
            </span>
            <span className="statistics-app-profile__name">{profileName}</span>
            <ChevronDown
              aria-hidden="true"
              className={`statistics-app-profile__chevron${isProfileMenuOpen ? ' is-open' : ''}`}
            />
          </button>

          {isProfileMenuOpen ? (
            <div
              aria-label="계정 메뉴"
              className="statistics-app-profile-dropdown"
              role="menu"
            >
              <button
                className="statistics-app-profile-logout"
                onClick={handleLogout}
                role="menuitem"
                type="button"
              >
                <LogOut aria-hidden="true" />
                <span>로그아웃</span>
              </button>
            </div>
          ) : null}
        </div>
      </header>

      <Tabs
        className={`statistics-tabs${statisticsDashboard.isNavbarCollapsed ? ' is-collapsed' : ''}`}
        onValueChange={statisticsDashboard.onStatisticsTabChange}
        orientation="vertical"
        value={statisticsDashboard.activeStatisticsTab}
      >
        <StatisticsSidebar
          activeChildName={childManagement.selectedChildName}
          isChildListOpen={childManagement.isChildListOpen}
          isCollapsed={statisticsDashboard.isNavbarCollapsed}
          onOpenChildList={childManagement.openChildList}
          onToggleCollapsed={statisticsDashboard.onToggleNavbar}
        />

        <div className="statistics-panels" onClickCapture={handlePanelClick}>
          {childManagement.isChildListOpen ? (
            <Suspense fallback={<StatisticsPanelFallback />}>
              <ChildListPage
                {...childManagement.childListProps}
                onOpenDashboard={openChildDashboard}
              />
            </Suspense>
          ) : (
            <>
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
                      <Typography
                        as="h1"
                        className="dashboard-title"
                        id="dashboard-title"
                        variant="h1"
                      >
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

                  {childManagement.selectedChildApiId !== null ? (
                    <AiAssistantChat
                      childId={childManagement.selectedChildApiId}
                      childName={childManagement.selectedChildName}
                    />
                  ) : null}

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
                      <Typography
                        as="h1"
                        className="dashboard-title"
                        id="records-title"
                        variant="h1"
                      >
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
            </>
          )}
        </div>
      </Tabs>
    </main>
  );
}
