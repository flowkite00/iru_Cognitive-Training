import {
  Cake,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  NotebookText,
  Phone,
  ScanBarcode,
  ShieldCheck,
  Trash2,
  UserRound,
  UsersRound,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type {
  KeyboardEvent,
  MouseEvent,
  PointerEvent as ReactPointerEvent,
  ReactNode,
} from 'react';

import type { ChildProfile } from '@/entities/student';
import { formatProfileDate } from '@/entities/student';
import { Badge } from '@/shared/ui/primitives/badge';
import { Button } from '@/shared/ui/primitives/button';
import {
  Card,
  CardContent,
  CardFooter,
} from '@/shared/ui/primitives/card';

type StatisticsSidebarProps = {
  activeChild: ChildProfile | null;
  isNavbarCollapsed: boolean;
  isActiveChildLoading: boolean;
  isChildListOpen: boolean;
  onDeleteSerial: (childId: string) => void;
  onNavbarCollapsedChange: (isCollapsed: boolean) => void;
  onOpenChildList: () => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  onToggleNavbar: () => void;
};

export function StatisticsSidebar({
  activeChild,
  isNavbarCollapsed,
  isActiveChildLoading,
  isChildListOpen,
  onDeleteSerial,
  onNavbarCollapsedChange,
  onOpenChildList,
  onOpenSerialModal,
  onToggleNavbar,
}: StatisticsSidebarProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const didDragResizeRef = useRef(false);
  const ignoreNextClickRef = useRef(false);
  const [activePopover, setActivePopover] = useState<ActiveProfilePopover | null>(null);
  const childDetails = activeChild ? createChildProfileDetails(activeChild) : [];
  const activeDetail =
    childDetails.find((detail) => detail.id === activePopover?.id) ?? null;
  const shouldShowChildSelectionRequired =
    isChildListOpen || (!activeChild && !isActiveChildLoading);

  useEffect(() => {
    if (!activePopover) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target instanceof Element ? event.target : null;

      if (
        target?.closest('.statistics-child-profile-popover') ||
        target?.closest('.statistics-child-profile-popover-trigger')
      ) {
        return;
      }

      setActivePopover(null);
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setActivePopover(null);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [activePopover]);

  const openDetailPopover = (
    detailId: ChildProfileDetailId,
    event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
  ) => {
    if (!isNavbarCollapsed) {
      return;
    }

    const shellBounds = shellRef.current?.getBoundingClientRect();
    const triggerBounds = event.currentTarget.getBoundingClientRect();
    const rawTop = shellBounds
      ? triggerBounds.top - shellBounds.top + triggerBounds.height / 2
      : triggerBounds.top + triggerBounds.height / 2;
    const top = shellBounds ? Math.min(Math.max(rawTop, 72), shellBounds.height - 72) : rawTop;

    setActivePopover((current) =>
      current?.id === detailId ? null : { id: detailId, top },
    );
  };

  const handleResizePointerDown = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.button !== 0) {
      return;
    }

    dragStartXRef.current = event.clientX;
    didDragResizeRef.current = false;
    setActivePopover(null);
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const handleResizePointerMove = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (dragStartXRef.current === null) {
      return;
    }

    const deltaX = event.clientX - dragStartXRef.current;

    if (Math.abs(deltaX) < 18) {
      return;
    }

    const nextCollapsed = deltaX < 0;
    didDragResizeRef.current = true;
    ignoreNextClickRef.current = true;

    if (nextCollapsed !== isNavbarCollapsed) {
      onNavbarCollapsedChange(nextCollapsed);
    }
  };

  const handleResizePointerEnd = (event: ReactPointerEvent<HTMLButtonElement>) => {
    dragStartXRef.current = null;

    if (didDragResizeRef.current) {
      ignoreNextClickRef.current = true;
    }

    didDragResizeRef.current = false;

    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const handleResizeToggleClick = (event: MouseEvent<HTMLButtonElement>) => {
    if (ignoreNextClickRef.current) {
      ignoreNextClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    setActivePopover(null);
    onToggleNavbar();
  };

  return (
    <div className="statistics-navbar-shell" ref={shellRef}>
      <Button
        aria-expanded={!isNavbarCollapsed}
        aria-label={isNavbarCollapsed ? '사이드바 펼치기' : '사이드바 접기'}
        className="statistics-navbar-resize-handle"
        onClick={handleResizeToggleClick}
        onPointerCancel={handleResizePointerEnd}
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={handleResizePointerEnd}
        size="icon"
        title="클릭 또는 드래그로 사이드바 크기 조절"
        type="button"
        variant="outline"
      >
        {isNavbarCollapsed ? (
          <ChevronRight aria-hidden="true" />
        ) : (
          <ChevronLeft aria-hidden="true" />
        )}
      </Button>
      <aside className="statistics-navbar" aria-label="아동 관리 사이드바">
        <Button
          className="statistics-sidebar-child-list-button"
          onClick={onOpenChildList}
          title="아동 목록으로"
          type="button"
          variant="outline"
        >
          <UsersRound aria-hidden="true" />
          <span>아동 목록으로</span>
        </Button>
        {shouldShowChildSelectionRequired ? (
          <section className="statistics-nav-section" aria-label="아동 상세 안내">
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
        ) : activeChild ? (
          <section
            className="statistics-nav-section statistics-child-profile-section"
            aria-label="아동 상세"
          >
            <Card
              aria-label={`${activeChild.name} 아동 상세 정보`}
              className="statistics-child-profile-card"
            >
              <ChildProfileDetailSurface
                detail={childDetails[0]}
                isActive={activePopover?.id === childDetails[0]?.id}
                isNavbarCollapsed={isNavbarCollapsed}
                onActivate={openDetailPopover}
                className="statistics-child-profile-header"
              >
                <span className="statistics-child-profile-avatar" aria-hidden="true">
                  <UserRound />
                </span>
                <span className="statistics-child-profile-heading">
                  <span className="statistics-child-profile-name">
                    {activeChild.name}
                    <span className="statistics-child-profile-badge">
                      [ {activeChild.gender} ]
                    </span>
                  </span>
                </span>
              </ChildProfileDetailSurface>

              <CardContent className="statistics-child-profile-content">
                <div className="statistics-child-profile-facts">
                  <ChildProfileFact
                    detail={childDetails[5]}
                    isActive={activePopover?.id === childDetails[5]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                    wide
                  />
                </div>

                <ChildProfileDetailSurface
                  detail={childDetails[1]}
                  isActive={activePopover?.id === childDetails[1]?.id}
                  isNavbarCollapsed={isNavbarCollapsed}
                  onActivate={openDetailPopover}
                  className="statistics-child-serial-card"
                  as="section"
                >
                  <span className="statistics-child-serial-card__icon" aria-hidden="true">
                    {childDetails[1].icon}
                  </span>
                  <span className="statistics-child-serial-card__body">
                    <span className="statistics-child-serial-card__label">
                      숙제 시리얼 번호
                    </span>
                    <span className="statistics-child-serial-card__value-row">
                      <Badge className="statistics-child-serial-badge" variant={activeChild.serialNumber ? 'default' : 'secondary'}>
                        [ {activeChild.serialNumber ? '설정 완료' : '설정 전'} ]
                      </Badge>
                      <span className="statistics-child-serial-card__validity">
                        ({activeChild.serialValidUntil
                          ? `유효기간 ${formatProfileDate(activeChild.serialValidUntil)}`
                          : '유효기간 설정 전'})
                      </span>
                    </span>
                  </span>
                </ChildProfileDetailSurface>

                <div className="statistics-child-profile-facts">
                  <ChildProfileFact
                    detail={childDetails[2]}
                    isActive={activePopover?.id === childDetails[2]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                  />
                  <ChildProfileFact
                    detail={childDetails[4]}
                    isActive={activePopover?.id === childDetails[4]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                  />
                  <ChildProfileFact
                    detail={childDetails[3]}
                    isActive={activePopover?.id === childDetails[3]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                  />
                  <ChildProfileFact
                    detail={childDetails[6]}
                    isActive={activePopover?.id === childDetails[6]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                  />
                </div>

                <ChildProfileDetailSurface
                  detail={childDetails[7]}
                  isActive={activePopover?.id === childDetails[7]?.id}
                  isNavbarCollapsed={isNavbarCollapsed}
                  onActivate={openDetailPopover}
                  className="statistics-child-profile-memo"
                >
                  <span className="statistics-child-profile-memo__icon" aria-hidden="true">
                    {childDetails[7].icon}
                  </span>
                  <span className="statistics-child-profile-memo__label">메모</span>
                  <p className={!activeChild.memo ? 'is-empty' : ''}>
                    {activeChild.memo || '등록된 메모가 없습니다.'}
                  </p>
                </ChildProfileDetailSurface>
              </CardContent>

              <CardFooter className="statistics-child-serial-actions">
                <Button
                  onClick={() => onOpenSerialModal(activeChild)}
                  type="button"
                  variant="default"
                  className="statistics-child-serial-issue"
                >
                  <KeyRound aria-hidden="true" />
                  [ 숙제 시리얼 발급 ]
                </Button>
                {activeChild.serialNumber ? (
                  <Button
                    className="statistics-child-serial-delete"
                    onClick={() => onDeleteSerial(activeChild.id)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Trash2 aria-hidden="true" />
                    숙제 시리얼 폐기
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          </section>
        ) : null}
      </aside>
      {isNavbarCollapsed && activeDetail && activePopover ? (
        <ChildProfileDetailPopover
          activeChild={activeChild}
          detail={activeDetail}
          onClose={() => setActivePopover(null)}
          onDeleteSerial={onDeleteSerial}
          onOpenSerialModal={onOpenSerialModal}
          top={activePopover.top}
        />
      ) : null}
    </div>
  );
}

type ChildProfileDetailId =
  | 'current-child'
  | 'temporary-serial'
  | 'birth-date'
  | 'guardian'
  | 'registered-at'
  | 'external-serial'
  | 'guardian-phone'
  | 'memo';

type ChildProfileDetail = {
  id: ChildProfileDetailId;
  icon: ReactNode;
  label: string;
  meta?: string;
  value: string;
};

type ActiveProfilePopover = {
  id: ChildProfileDetailId;
  top: number;
};

function createChildProfileDetails(activeChild: ChildProfile): ChildProfileDetail[] {
  return [
    {
      id: 'current-child',
      icon: <UserRound aria-hidden="true" />,
      label: '현재 아동',
      meta: activeChild.gender,
      value: activeChild.name,
    },
    {
      id: 'temporary-serial',
      icon: <KeyRound aria-hidden="true" />,
      label: '숙제 시리얼 번호',
      meta: `유효기간 ${
        activeChild.serialValidUntil
          ? formatProfileDate(activeChild.serialValidUntil)
          : '설정 전'
      }`,
      value: activeChild.serialNumber || '설정 전',
    },
    {
      id: 'birth-date',
      icon: <Cake aria-hidden="true" />,
      label: '생년월일',
      value: formatProfileDate(activeChild.birthDate),
    },
    {
      id: 'guardian',
      icon: <ShieldCheck aria-hidden="true" />,
      label: '보호자',
      value: activeChild.guardianName || '-',
    },
    {
      id: 'registered-at',
      icon: <CalendarDays aria-hidden="true" />,
      label: '등록일자',
      value: formatProfileDate(activeChild.registeredAt),
    },
    {
      id: 'external-serial',
      icon: <ScanBarcode aria-hidden="true" />,
      label: '센터 시리얼 번호',
      value: activeChild.externalSerialNumber || '-',
    },
    {
      id: 'guardian-phone',
      icon: <Phone aria-hidden="true" />,
      label: '보호자 연락처',
      value: activeChild.guardianPhone || '-',
    },
    {
      id: 'memo',
      icon: <NotebookText aria-hidden="true" />,
      label: '메모',
      value: activeChild.memo || '등록된 메모가 없습니다.',
    },
  ];
}

type ChildProfileDetailSurfaceProps = {
  as?: 'div' | 'section';
  children: ReactNode;
  className: string;
  detail: ChildProfileDetail;
  isActive: boolean;
  isNavbarCollapsed: boolean;
  onActivate: (
    detailId: ChildProfileDetailId,
    event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
  ) => void;
};

function ChildProfileDetailSurface({
  as = 'div',
  children,
  className,
  detail,
  isActive,
  isNavbarCollapsed,
  onActivate,
}: ChildProfileDetailSurfaceProps) {
  const interactiveClassName = `${className}${
    isNavbarCollapsed ? ' statistics-child-profile-popover-trigger' : ''
  }${isActive ? ' is-popover-active' : ''}`;

  if (!isNavbarCollapsed) {
    if (as === 'section') {
      return (
        <section aria-label={detail.label} className={interactiveClassName}>
          {children}
        </section>
      );
    }

    return <div className={interactiveClassName}>{children}</div>;
  }

  return (
    <div
      aria-controls={isActive ? 'statistics-child-profile-popover' : undefined}
      aria-expanded={isActive}
      aria-label={`${detail.label} 상세 보기`}
      className={interactiveClassName}
      onClick={(event) => onActivate(detail.id, event)}
      onKeyDown={(event) => {
        if (event.key === 'Enter' || event.key === ' ') {
          event.preventDefault();
          onActivate(detail.id, event);
        }
      }}
      role="button"
      tabIndex={0}
      title={`${detail.label} 상세 보기`}
    >
      {children}
    </div>
  );
}

type ChildProfileDetailPopoverProps = {
  activeChild: ChildProfile | null;
  detail: ChildProfileDetail;
  onClose: () => void;
  onDeleteSerial: (childId: string) => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  top: number;
};

function ChildProfileDetailPopover({
  activeChild,
  detail,
  onClose,
  onDeleteSerial,
  onOpenSerialModal,
  top,
}: ChildProfileDetailPopoverProps) {
  const serialActionChild = detail.id === 'temporary-serial' ? activeChild : null;

  return (
    <div
      aria-label={`${detail.label} 상세 정보`}
      className={`statistics-child-profile-popover${
        serialActionChild ? ' has-actions' : ''
      }${detail.id === 'memo' ? ' has-memo' : ''}`}
      id="statistics-child-profile-popover"
      role="dialog"
      style={{ top }}
    >
      <span className="statistics-child-profile-popover__icon">{detail.icon}</span>
      <span className="statistics-child-profile-popover__body">
        <span className="statistics-child-profile-popover__label">{detail.label}</span>
        <strong title={detail.value}>{detail.value}</strong>
        {detail.meta ? (
          <span className="statistics-child-profile-popover__meta">{detail.meta}</span>
        ) : null}
      </span>
      {serialActionChild ? (
        <div className="statistics-child-profile-popover__actions">
          <Button
            onClick={() => {
              onClose();
              onOpenSerialModal(serialActionChild);
            }}
            size="sm"
            type="button"
            variant="outline"
          >
            <KeyRound aria-hidden="true" />
            임시 시리얼 발급
          </Button>
          {serialActionChild.serialNumber ? (
            <Button
              className="statistics-child-serial-delete"
              onClick={() => {
                onDeleteSerial(serialActionChild.id);
                onClose();
              }}
              size="sm"
              type="button"
              variant="outline"
            >
              <Trash2 aria-hidden="true" />
              임시 시리얼 폐기
            </Button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

type ChildProfileFactProps = {
  detail: ChildProfileDetail;
  isActive: boolean;
  isNavbarCollapsed: boolean;
  onActivate: (
    detailId: ChildProfileDetailId,
    event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
  ) => void;
  wide?: boolean;
};

function ChildProfileFact({
  detail,
  isActive,
  isNavbarCollapsed,
  onActivate,
  wide = false,
}: ChildProfileFactProps) {
  return (
    <ChildProfileDetailSurface
      detail={detail}
      isActive={isActive}
      isNavbarCollapsed={isNavbarCollapsed}
      onActivate={onActivate}
      className={`statistics-child-profile-fact${wide ? ' is-wide' : ''}`}
    >
      <span className="statistics-child-profile-fact__icon">{detail.icon}</span>
      <span className="statistics-child-profile-fact__label">{detail.label}</span>
      <strong title={detail.value}>{detail.value}</strong>
    </ChildProfileDetailSurface>
  );
}
