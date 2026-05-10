import {
  faBars,
  faUserGroup,
} from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { LogOut } from 'lucide-react';

import { Button } from '@/shared/ui';
import {
  TabsList,
  TabsTrigger,
} from '@/shared/ui/primitives/tabs';
import { statisticsTabs } from '@/widgets/statistics-dashboard';

type StatisticsSidebarProps = {
  isCollapsed: boolean;
  onBackToLogin: () => void;
  onOpenChildList: () => void;
  onToggleCollapsed: () => void;
};

export function StatisticsSidebar({
  isCollapsed,
  onBackToLogin,
  onOpenChildList,
  onToggleCollapsed,
}: StatisticsSidebarProps) {
  return (
    <aside className="statistics-navbar" aria-label="통계 메뉴">
      <Button
        aria-expanded={!isCollapsed}
        aria-label={isCollapsed ? '통계 메뉴 펼치기' : '통계 메뉴 접기'}
        className="statistics-navbar-toggle"
        onClick={onToggleCollapsed}
        size="icon"
        title={isCollapsed ? '메뉴 펼치기' : '메뉴 접기'}
        variant="outline"
      >
        <FontAwesomeIcon aria-hidden="true" icon={faBars} />
      </Button>

      <Button
        aria-label="아이 목록"
        className="statistics-child-button statistics-nav-button"
        onClick={onOpenChildList}
        size="lg"
        title="아이 목록"
        variant="outline"
      >
        <FontAwesomeIcon
          aria-hidden="true"
          className="statistics-nav-icon"
          icon={faUserGroup}
        />
        <span className="statistics-nav-label">아이 목록</span>
      </Button>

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

      <Button
        aria-label="로그인으로 돌아가기"
        className="statistics-login-button statistics-nav-button"
        onClick={onBackToLogin}
        size="lg"
        title="로그인으로 돌아가기"
        variant="outline"
      >
        <LogOut aria-hidden="true" className="statistics-nav-icon" />
        <span className="statistics-nav-label">로그인으로</span>
      </Button>
    </aside>
  );
}
