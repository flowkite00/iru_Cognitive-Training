import { faUserGroup } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { ChevronDown, ChevronLeft, ChevronRight, UserRound } from 'lucide-react';

import { Button } from '@/shared/ui';
import {
  TabsList,
  TabsTrigger,
} from '@/shared/ui/primitives/tabs';
import { statisticsTabs } from '@/widgets/statistics-dashboard';

type StatisticsSidebarProps = {
  activeChildName: string;
  isChildListOpen: boolean;
  isCollapsed: boolean;
  onOpenChildList: () => void;
  onToggleCollapsed: () => void;
};

export function StatisticsSidebar({
  activeChildName,
  isChildListOpen,
  isCollapsed,
  onOpenChildList,
  onToggleCollapsed,
}: StatisticsSidebarProps) {
  return (
    <div className="statistics-navbar-shell">
      <div className="statistics-navbar-header">
        <Button
          aria-expanded={!isCollapsed}
          aria-label={isCollapsed ? '통계 메뉴 펼치기' : '통계 메뉴 접기'}
          className="statistics-navbar-toggle"
          onClick={onToggleCollapsed}
          size="icon"
          title={isCollapsed ? '메뉴 펼치기' : '메뉴 접기'}
          variant="ghost"
        >
          {isCollapsed ? (
            <ChevronRight aria-hidden="true" />
          ) : (
            <ChevronLeft aria-hidden="true" />
          )}
        </Button>
      </div>

      <aside className="statistics-navbar" aria-label="통계 메뉴">
        <nav className="statistics-nav-section" aria-label="아이 관리">
          <p className="statistics-nav-section-title">아이 관리</p>
          <Button
            aria-label="아이 목록"
            className={`statistics-child-button statistics-nav-button${
              isChildListOpen ? ' is-active' : ''
            }`}
            onClick={onOpenChildList}
            size="lg"
            title="아이 목록"
            variant="ghost"
          >
            <FontAwesomeIcon
              aria-hidden="true"
              className="statistics-nav-icon"
              icon={faUserGroup}
            />
            <span className="statistics-nav-label">아이 목록</span>
          </Button>
        </nav>

        {isChildListOpen ? (
          <section className="statistics-nav-section" aria-label="대시보드 메뉴 안내">
            <p className="statistics-nav-section-title">대시보드</p>
            <div className="statistics-dashboard-disabled-card">
              <span className="statistics-dashboard-disabled-card__icon">
                <UserRound aria-hidden="true" />
              </span>
              <span className="statistics-dashboard-disabled-card__body">
                <strong>아동 선택 필요</strong>
                <span>대시보드로 이동하면 통계 메뉴가 열립니다.</span>
              </span>
            </div>
          </section>
        ) : (
          <>
            <section className="statistics-active-child" aria-label="현재 선택된 아이">
              <span className="statistics-active-child__avatar">
                <UserRound aria-hidden="true" />
              </span>
              <span className="statistics-active-child__body">
                <span className="statistics-active-child__eyebrow">현재 아동</span>
                <strong>{activeChildName}</strong>
              </span>
              <ChevronDown aria-hidden="true" className="statistics-active-child__chevron" />
            </section>

            <nav className="statistics-nav-section" aria-label={`${activeChildName} 통계 메뉴`}>
              <p className="statistics-nav-section-title">대시보드</p>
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
            </nav>
          </>
        )}
      </aside>
    </div>
  );
}
