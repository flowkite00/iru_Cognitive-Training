import { ChevronDown, LogOut, Search, X } from 'lucide-react';
import { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import type {
  CSSProperties,
  KeyboardEvent as ReactKeyboardEvent,
  MouseEvent,
} from 'react';

import './OverallStatisticsPage.css';
import './ui/StatisticsDashboard.css';
import { StatisticsSidebar } from './ui/StatisticsSidebar';

import type {
  AreaId,
  LearningRecordDatum,
  LearningRecordGame,
  PlannedTrainingStatus,
} from '@/entities/statistics';
import type { ChildProfile } from '@/entities/student';
import {
  NextDifficultyPlanner,
  difficultyGameOptions,
  getMaxDifficultyForGame,
} from '@/features/difficulty-planner';
import { TemporarySerialModal, useChildManagement } from '@/features/student-mgmt';
import { Button, Typography } from '@/shared/ui';
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from '@/shared/ui/primitives/tabs';
import { AiAssistantChat } from '@/widgets/ai-assistant-chat';
import type { ChildGameStagesResponse } from '@/widgets/statistics-dashboard/api';
import {
  AreaNavigation,
  statisticsTabs,
  useStatisticsDashboard,
} from '@/widgets/statistics-dashboard';
import type { StatisticsTabId } from '@/widgets/statistics-dashboard';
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
  initialAreaId?: AreaId | null;
  initialChildId?: string | null;
  initialStatisticsTab?: StatisticsTabId;
  isChildListRoute?: boolean;
  onBackToLogin: () => void;
  onOpenChildList?: () => void;
  onOpenDashboard?: (childId: string) => void;
  onStatisticsTabChange?: (tabId: StatisticsTabId, childId: string | null) => void;
  onAreaChange?: (areaId: AreaId, childId: string | null) => void;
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

function normalizeChildSearchText(value: string) {
  return value.trim().toLowerCase();
}

function matchesChildSearch(profile: ChildProfile, searchTerm: string) {
  if (!searchTerm) {
    return true;
  }

  return [
    profile.name,
    profile.guardianName,
    profile.guardianPhone,
    profile.serialNumber,
    profile.externalSerialNumber,
  ].some((value) => normalizeChildSearchText(value).includes(searchTerm));
}

type MainStageSummaryItem = {
  areaId: AreaId;
  areaLabel: string;
  games: {
    gameName: string;
    maxStage: number;
    stage: number;
  }[];
};

const mainStageAreaIdByDomainId: Record<number, AreaId> = {
  1: 'attention',
  2: 'memory',
  3: 'language',
  4: 'problem-solving',
};

function getLatestAreaGame(
  records: LearningRecordDatum[],
  areaId: AreaId,
  gameName: string,
): LearningRecordGame | null {
  const recordsByRecent = [...records]
    .filter((record) => record.status === 'completed')
    .sort((left, right) => right.date.getTime() - left.date.getTime());

  for (const record of recordsByRecent) {
    const game = record.games[areaId].find(
      (candidate) => candidate.gameName === gameName && candidate.stage > 0,
    );

    if (game) {
      return game;
    }
  }

  return null;
}

function buildMainStageSummary(
  records: LearningRecordDatum[],
): MainStageSummaryItem[] {
  return difficultyGameOptions.map((area) => ({
    areaId: area.id,
    areaLabel: area.areaLabel,
    games: area.games.map((gameName) => {
      const latestGame = getLatestAreaGame(records, area.id, gameName);

      return {
        gameName,
        maxStage: getMaxDifficultyForGame(gameName),
        stage: latestGame?.stage ?? 0,
      };
    }),
  }));
}

function normalizeStageValue(value: number | null | undefined) {
  return Number.isFinite(value) && value !== null && value !== undefined
    ? Math.max(0, Math.trunc(value))
    : 0;
}

function normalizeMaxStageValue(gameName: string, value: number | null | undefined) {
  return Number.isFinite(value) && value !== null && value !== undefined && value > 0
    ? Math.trunc(value)
    : getMaxDifficultyForGame(gameName);
}

function buildMainStageSummaryFromApi(
  gameStages: ChildGameStagesResponse | null,
): MainStageSummaryItem[] | null {
  if (!gameStages || !Array.isArray(gameStages.domains)) {
    return null;
  }

  return gameStages.domains
    .map((domain) => {
      const areaId = mainStageAreaIdByDomainId[domain.domainId];

      if (!areaId) {
        return null;
      }

      return {
        areaId,
        areaLabel: domain.domainName,
        games: domain.games.map((game) => ({
          gameName: game.gameName,
          maxStage: normalizeMaxStageValue(game.gameName, game.maxDifficultyLevel),
          stage: normalizeStageValue(game.difficultyLevel),
        })),
      };
    })
    .filter((item): item is MainStageSummaryItem => item !== null);
}

function MainStageCards({ items }: { items: MainStageSummaryItem[] }) {
  return (
    <section className="main-stage-grid" aria-label="영역별 최신 게임 단계">
      {items.map((item) => (
        <article className="main-stage-card" key={item.areaId}>
          <span className="main-stage-card__eyebrow">{item.areaLabel}</span>
          <div className="main-stage-card__games" aria-label={`${item.areaLabel} 게임 단계`}>
            {item.games.map((game) => {
              const progress =
                game.maxStage > 0
                  ? Math.min(100, Math.max(0, (game.stage / game.maxStage) * 100))
                  : 0;
              const progressStyle = {
                '--stage-progress': `${progress}%`,
              } as CSSProperties;

              return (
              <div className="main-stage-card__game-row" key={game.gameName}>
                <strong className="main-stage-card__game">{game.gameName}</strong>
                <span className="main-stage-card__stage" style={progressStyle}>
                  <span className="main-stage-card__stage-text">
                  {game.stage}/{game.maxStage}단계
                  </span>
                  <span className="main-stage-card__stage-track" aria-hidden="true">
                    <span className="main-stage-card__stage-fill" />
                  </span>
                </span>
              </div>
              );
            })}
          </div>
        </article>
      ))}
    </section>
  );
}

export function OverallStatisticsPage({
  initialAreaId = null,
  initialChildId = null,
  initialStatisticsTab = 'overall',
  isChildListRoute = true,
  onBackToLogin,
  onOpenChildList,
  onOpenDashboard,
  onStatisticsTabChange,
  profileName,
}: OverallStatisticsPageProps) {
  const childManagement = useChildManagement({
    initialChildId,
    initialIsChildListOpen: isChildListRoute,
    onOpenChildList,
    onOpenDashboard,
  });
  const statisticsDashboard = useStatisticsDashboard(childManagement.selectedChildApiId);
  const [isProfileMenuOpen, setIsProfileMenuOpen] = useState(false);
  const [childDashboardSearch, setChildDashboardSearch] = useState('');
  const [isChildDashboardSearchOpen, setIsChildDashboardSearchOpen] = useState(false);
  const [isRecordsDifficultyModalOpen, setIsRecordsDifficultyModalOpen] =
    useState(false);
  const profileMenuRef = useRef<HTMLDivElement>(null);
  const childDashboardSearchRef = useRef<HTMLDivElement>(null);
  const isDashboardNavigationDisabled =
    childManagement.isChildListOpen || childManagement.selectedChildProfile === null;
  const normalizedChildDashboardSearch = normalizeChildSearchText(childDashboardSearch);
  const shouldShowChildDashboardSearchResults =
    isChildDashboardSearchOpen && normalizedChildDashboardSearch.length > 0;
  const childDashboardSearchResults = useMemo(
    () =>
      childManagement.childListProps.profiles
        .filter((profile) => matchesChildSearch(profile, normalizedChildDashboardSearch))
        .slice(0, 6),
    [childManagement.childListProps.profiles, normalizedChildDashboardSearch],
  );
  const mainStageSummary = useMemo(
    () => {
      const apiSummary = buildMainStageSummaryFromApi(
        statisticsDashboard.gameStageProps.stages,
      );

      if (apiSummary) {
        return apiSummary;
      }

      return buildMainStageSummary(statisticsDashboard.learningRecordProps.records);
    },
    [
      statisticsDashboard.gameStageProps.stages,
      statisticsDashboard.learningRecordProps.records,
    ],
  );
  const openChildDashboard = (childId: string) => {
    childManagement.childListProps.onOpenDashboard(childId);
    statisticsDashboard.onStatisticsTabChange('overall');
  };

  useEffect(() => {
    statisticsDashboard.onStatisticsTabChange(initialStatisticsTab);
  }, [initialStatisticsTab]);

  useEffect(() => {
    if (initialAreaId) {
      statisticsDashboard.onAreaChange(initialAreaId);
    }
  }, [initialAreaId]);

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

  useEffect(() => {
    if (!isChildDashboardSearchOpen) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (
        childDashboardSearchRef.current &&
        event.target instanceof Node &&
        !childDashboardSearchRef.current.contains(event.target)
      ) {
        setIsChildDashboardSearchOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsChildDashboardSearchOpen(false);
      }
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isChildDashboardSearchOpen]);

  useEffect(() => {
    if (!isRecordsDifficultyModalOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsRecordsDifficultyModalOpen(false);
      }
    };

    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isRecordsDifficultyModalOpen]);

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

  const handleChildDashboardSearchSelect = (profile: ChildProfile) => {
    setChildDashboardSearch('');
    setIsChildDashboardSearchOpen(false);
    openChildDashboard(profile.id);
  };

  const handleChildDashboardSearchKeyDown = (
    event: ReactKeyboardEvent<HTMLInputElement>,
  ) => {
    if (event.key !== 'Enter') {
      return;
    }

    const firstResult = childDashboardSearchResults[0];

    if (!firstResult) {
      return;
    }

    event.preventDefault();
    handleChildDashboardSearchSelect(firstResult);
  };

  const handleStatisticsTabChange = (value: string) => {
    if (isDashboardNavigationDisabled) {
      return;
    }

    onStatisticsTabChange?.(
      value as StatisticsTabId,
      childManagement.selectedChildProfile?.id ?? null,
    );
    statisticsDashboard.onStatisticsTabChange(value);
  };

  const handleAreaChange = (areaId: AreaId) => {
    // Keep area tabs as in-page controls so the scrolled cumulative section does not remount.
    statisticsDashboard.onAreaChange(areaId);
  };
  const handleRecordsCreateTraining = (
    date: Date,
    status: PlannedTrainingStatus,
  ) => {
    statisticsDashboard.prepareScheduledTraining(date, status);
    setIsRecordsDifficultyModalOpen(true);
  };
  const handleRecordsEditTraining = (
    date: Date,
    status: PlannedTrainingStatus,
  ) => {
    statisticsDashboard.calendarProps.onEditScheduledTraining(date, status);
    setIsRecordsDifficultyModalOpen(true);
  };
  const closeRecordsDifficultyModal = () => {
    setIsRecordsDifficultyModalOpen(false);
  };
  const handleRecordsDifficultySave = () => {
    void Promise.resolve(statisticsDashboard.difficultyPlannerProps.onSave()).then(() => {
      setIsRecordsDifficultyModalOpen(false);
    });
  };
  const statisticsTabsClassName = `statistics-tabs${
    statisticsDashboard.isNavbarCollapsed ? ' is-collapsed' : ''
  }${childManagement.isChildListOpen ? ' is-child-list' : ''}`;

  return (
    <main className="overall-page-frame">
      <Tabs
        className="overall-page"
        onValueChange={handleStatisticsTabChange}
        value={statisticsDashboard.activeStatisticsTab}
      >
        <header
          className={`statistics-app-header${
            childManagement.isChildListOpen ? ' is-child-list' : ''
          }`}
        >
          <div className="statistics-app-brand-cluster">
            <button
              className="statistics-app-brand"
              aria-label="아동 목록으로 이동"
              onClick={childManagement.openChildList}
              type="button"
            >
              <span className="statistics-app-brand__mark">E</span>
              <span className="statistics-app-brand__name">E-roun</span>
            </button>
          </div>

          {!childManagement.isChildListOpen ? (
            <TabsList
              aria-label="통계 화면 이동"
              className="statistics-top-tab-list"
              variant="default"
            >
              {statisticsTabs.map((tab) => (
                <TabsTrigger
                  aria-label={tab.label}
                  className="statistics-top-tab-trigger"
                  disabled={isDashboardNavigationDisabled}
                  key={tab.id}
                  title={
                    isDashboardNavigationDisabled
                      ? '아동 상세에서 대시보드로 이동한 뒤 사용할 수 있습니다.'
                      : tab.label
                  }
                  value={tab.id}
                >
                  <span>{tab.label}</span>
                </TabsTrigger>
              ))}
            </TabsList>
          ) : null}

          {!childManagement.isChildListOpen ? (
          <div className="statistics-child-dashboard-search" ref={childDashboardSearchRef}>
            <label
              className={`statistics-child-dashboard-search__field${
                isChildDashboardSearchOpen ? ' is-open' : ''
              }`}
            >
              <Search aria-hidden="true" />
              <input
                aria-autocomplete="list"
                aria-controls="statistics-child-dashboard-search-results"
                aria-expanded={isChildDashboardSearchOpen}
                aria-label="아이 대시보드 바로 검색"
                onChange={(event) => {
                  setChildDashboardSearch(event.target.value);
                  setIsChildDashboardSearchOpen(true);
                }}
                onKeyDown={handleChildDashboardSearchKeyDown}
                placeholder="다른 아동으로"
                role="combobox"
                type="search"
                value={childDashboardSearch}
              />
              {childDashboardSearch ? (
                <button
                  aria-label="검색어 지우기"
                  className="statistics-child-dashboard-search__clear"
                  onClick={() => {
                    setChildDashboardSearch('');
                    setIsChildDashboardSearchOpen(false);
                  }}
                  type="button"
                >
                  <X aria-hidden="true" />
                </button>
              ) : null}
            </label>

            {shouldShowChildDashboardSearchResults ? (
              <div
                className="statistics-child-dashboard-search__menu"
                id="statistics-child-dashboard-search-results"
                role="listbox"
              >
                {childManagement.childListProps.isLoading ? (
                  <div className="statistics-child-dashboard-search__empty" role="status">
                    아이 목록을 불러오는 중입니다.
                  </div>
                ) : childDashboardSearchResults.length > 0 ? (
                  childDashboardSearchResults.map((profile) => {
                    const isSelectedChild =
                      profile.id === childManagement.selectedChildProfile?.id;
                    const serialLabel =
                      profile.serialNumber || profile.externalSerialNumber || '시리얼 없음';

                    return (
                      <button
                        aria-selected={isSelectedChild}
                        className="statistics-child-dashboard-search__result"
                        key={profile.id}
                        onClick={() => handleChildDashboardSearchSelect(profile)}
                        role="option"
                        type="button"
                      >
                        <span className="statistics-child-dashboard-search__result-main">
                          <strong>{profile.name}</strong>
                          {isSelectedChild ? <em>현재</em> : null}
                        </span>
                        <span className="statistics-child-dashboard-search__result-meta">
                          {profile.guardianName || '보호자 없음'}
                          <span aria-hidden="true" />
                          {serialLabel}
                        </span>
                      </button>
                    );
                  })
                ) : (
                  <div className="statistics-child-dashboard-search__empty" role="status">
                    검색 결과가 없습니다.
                  </div>
                )}
              </div>
            ) : null}
          </div>
          ) : null}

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

        <div className={statisticsTabsClassName}>
          {!childManagement.isChildListOpen ? (
            <StatisticsSidebar
              activeChild={childManagement.selectedChildProfile}
              isActiveChildLoading={childManagement.childListProps.isLoading}
              isChildListOpen={childManagement.isChildListOpen}
              isNavbarCollapsed={statisticsDashboard.isNavbarCollapsed}
              onDeleteSerial={childManagement.childListProps.onDeleteSerial}
              onNavbarCollapsedChange={statisticsDashboard.onNavbarCollapsedChange}
              onOpenChildList={childManagement.openChildList}
              onOpenSerialModal={childManagement.childListProps.onOpenSerialModal}
              onToggleNavbar={statisticsDashboard.onToggleNavbar}
            />
          ) : null}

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
                <TabsContent className="statistics-panel" value="overall">
                  <section className="overall-dashboard main-dashboard" aria-labelledby="dashboard-title">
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
                          </span>
                          의 메인 대시보드
                        </Typography>
                      </div>
                    </header>

                    <div className="main-dashboard__topline">
                      <div className="main-dashboard__overview">
                        <Suspense fallback={<StatisticsPanelFallback />}>
                          <LearningOverviewCard {...statisticsDashboard.learningOverviewProps} />
                        </Suspense>
                      </div>

                      <MainStageCards items={mainStageSummary} />
                    </div>

                    <section className="main-dashboard__cumulative" aria-labelledby="main-cumulative-title">
                      <header className="dashboard-header cumulative-dashboard-header">
                        <div className="dashboard-title-group">
                          <Typography
                            as="h1"
                            className="dashboard-title"
                            id="main-cumulative-title"
                            variant="h1"
                          >
                            누적통계
                          </Typography>
                        </div>
                        <div className="cumulative-dashboard-tabs cumulative-area-selector">
                          <AreaNavigation
                            activeArea={statisticsDashboard.activeArea}
                            onAreaChange={handleAreaChange}
                          />
                        </div>
                      </header>

                      <Suspense fallback={<StatisticsPanelFallback />}>
                        <AreaDetailCharts
                          areaId={statisticsDashboard.activeArea}
                          childId={childManagement.selectedChildApiId}
                        />
                      </Suspense>
                    </section>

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
                          </span>
                          의 훈련 대시보드
                        </Typography>
                      </div>
                    </header>

                    <div className="dashboard-content dashboard-content--records">
                      <TrainingCalendarCard
                        {...statisticsDashboard.calendarProps}
                        onCreateScheduledTraining={handleRecordsCreateTraining}
                        onEditScheduledTraining={handleRecordsEditTraining}
                        selectOnDayClick={false}
                      />
                      <div className="records-scheduled-list">
                        <h2 className="records-scheduled-list__title">예정된 훈련</h2>
                        {(() => {
                          const scheduledMarks = statisticsDashboard.calendarProps.calendarMarks.filter(
                            (mark) => mark.status === 'untrained',
                          );

                          if (scheduledMarks.length === 0) {
                            return (
                              <p className="records-scheduled-list__empty">
                                예정된 훈련이 없습니다.
                              </p>
                            );
                          }

                          return (
                            <ul className="records-scheduled-list__items">
                              {scheduledMarks.map((mark, index) => (
                                <li className="records-scheduled-item" key={`${mark.date.toISOString()}-${index}`}>
                                  <span className="records-scheduled-item__date">
                                    {mark.date.getMonth() + 1}/{mark.date.getDate()}
                                  </span>
                                  <span className="records-scheduled-item__label">
                                    {mark.label}
                                  </span>
                                </li>
                              ))}
                            </ul>
                          );
                        })()}
                      </div>
                    </div>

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

              </>
            )}
          </div>
        </div>

        {childManagement.childListProps.isSerialModalOpen ? (
          <TemporarySerialModal
            childName={childManagement.childListProps.serialFormChildName}
            onChange={childManagement.childListProps.onChangeSerialForm}
            onClose={childManagement.childListProps.onCloseSerialModal}
            onSubmit={childManagement.childListProps.onSubmitSerial}
            values={childManagement.childListProps.serialFormValues}
          />
        ) : null}

        {isRecordsDifficultyModalOpen ? (
          <div
            aria-label="훈련 난이도 설정"
            className="records-difficulty-modal"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                closeRecordsDifficultyModal();
              }
            }}
            role="dialog"
            aria-modal="true"
          >
            <div className="records-difficulty-modal__panel">
              <NextDifficultyPlanner
                {...statisticsDashboard.difficultyPlannerProps}
                onBack={closeRecordsDifficultyModal}
                onSave={handleRecordsDifficultySave}
              />
            </div>
          </div>
        ) : null}

        {statisticsDashboard.deleteTrainingConfirmProps.isOpen ? (
          <div className="child-confirm-backdrop" role="presentation">
            <section
              aria-labelledby="training-delete-confirm-title"
              aria-modal="true"
              className="child-confirm-modal"
              role="dialog"
            >
              <header className="child-confirm-modal__header">
                <div>
                  <p className="child-confirm-modal__eyebrow">훈련 일정 삭제</p>
                  <h2 id="training-delete-confirm-title">
                    훈련 일정을 삭제하시겠습니까?
                  </h2>
                </div>
              </header>

              <p className="child-confirm-modal__description">
                {statisticsDashboard.deleteTrainingConfirmProps.label} 일정이 삭제됩니다.
                삭제 후에는 다시 복구할 수 없습니다.
              </p>

              <footer className="child-confirm-modal__actions">
                <Button
                  onClick={statisticsDashboard.deleteTrainingConfirmProps.onCancel}
                  type="button"
                  variant="outline"
                >
                  취소
                </Button>
                <Button
                  className="child-confirm-modal__confirm"
                  onClick={statisticsDashboard.deleteTrainingConfirmProps.onConfirm}
                  type="button"
                >
                  확인
                </Button>
              </footer>
            </section>
          </div>
        ) : null}

        {!childManagement.isChildListOpen && childManagement.selectedChildApiId !== null ? (
          <AiAssistantChat
            childId={childManagement.selectedChildApiId}
            childName={childManagement.selectedChildName}
          />
        ) : null}

        {statisticsDashboard.toast ? (
          <div
            className="statistics-toast"
            data-tone={statisticsDashboard.toast.tone}
            key={statisticsDashboard.toast.id}
            role={statisticsDashboard.toast.tone === 'error' ? 'alert' : 'status'}
          >
            <div className="statistics-toast__body">
              <strong>{statisticsDashboard.toast.title}</strong>
              <span>{statisticsDashboard.toast.description}</span>
            </div>
            <button
              aria-label="알림 닫기"
              className="statistics-toast__close"
              onClick={statisticsDashboard.dismissToast}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        ) : null}

        {childManagement.childListProps.toast ? (
          <div
            className="statistics-toast"
            data-tone={childManagement.childListProps.toast.tone}
            key={childManagement.childListProps.toast.id}
            role={childManagement.childListProps.toast.tone === 'error' ? 'alert' : 'status'}
          >
            <div className="statistics-toast__body">
              <strong>{childManagement.childListProps.toast.title}</strong>
              <span>{childManagement.childListProps.toast.description}</span>
            </div>
            <button
              aria-label="알림 닫기"
              className="statistics-toast__close"
              onClick={childManagement.childListProps.onDismissToast}
              type="button"
            >
              <X aria-hidden="true" />
            </button>
          </div>
        ) : null}
      </Tabs>
    </main>
  );
}
