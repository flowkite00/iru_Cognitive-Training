import {
  Cake,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  KeyRound,
  LogOut,
  NotebookText,
  Phone,
  ScanBarcode,
  ShieldCheck,
  Trash2,
  UserRound,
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
  isChildListOpen: boolean;
  onDeleteSerial: (childId: string) => void;
  onNavbarCollapsedChange: (isCollapsed: boolean) => void;
  onLogout: () => void;
  onOpenSerialModal: (child: ChildProfile) => void;
  onToggleNavbar: () => void;
  profileName: string;
};

export function StatisticsSidebar({
  activeChild,
  isNavbarCollapsed,
  isChildListOpen,
  onDeleteSerial,
  onNavbarCollapsedChange,
  onLogout,
  onOpenSerialModal,
  onToggleNavbar,
  profileName,
}: StatisticsSidebarProps) {
  const shellRef = useRef<HTMLDivElement>(null);
  const dragStartXRef = useRef<number | null>(null);
  const didDragResizeRef = useRef(false);
  const ignoreNextClickRef = useRef(false);
  const [activePopover, setActivePopover] = useState<ActiveProfilePopover | null>(null);
  const [isAccountMenuOpen, setIsAccountMenuOpen] = useState(false);
  const childDetails = activeChild ? createChildProfileDetails(activeChild) : [];
  const activeDetail =
    childDetails.find((detail) => detail.id === activePopover?.id) ?? null;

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

  useEffect(() => {
    if (!isAccountMenuOpen) {
      return;
    }

    function handlePointerDown(event: PointerEvent) {
      const target = event.target instanceof Element ? event.target : null;

      if (
        target?.closest('.statistics-navbar-account') ||
        target?.closest('.statistics-navbar-account-menu')
      ) {
        return;
      }

      setIsAccountMenuOpen(false);
    }

    function handleKeyDown(event: globalThis.KeyboardEvent) {
      if (event.key === 'Escape') {
        setIsAccountMenuOpen(false);
      }
    }

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isAccountMenuOpen]);

  const openDetailPopover = (
    detailId: ChildProfileDetailId,
    event: MouseEvent<HTMLElement> | KeyboardEvent<HTMLElement>,
  ) => {
    setIsAccountMenuOpen(false);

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
    setIsAccountMenuOpen(false);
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
    setIsAccountMenuOpen(false);
    onToggleNavbar();
  };

  const handleAccountMenuToggle = () => {
    setActivePopover(null);
    setIsAccountMenuOpen((current) => !current);
  };

  const handleAccountLogout = () => {
    setIsAccountMenuOpen(false);
    onLogout();
  };

  return (
    <div className="statistics-navbar-shell" ref={shellRef}>
      <Button
        aria-expanded={!isNavbarCollapsed}
        aria-label={isNavbarCollapsed ? '?ъ씠?쒕컮 ?쇱튂湲? : '?ъ씠?쒕컮 ?묎린'}
        className="statistics-navbar-resize-handle"
        onClick={handleResizeToggleClick}
        onPointerCancel={handleResizePointerEnd}
        onPointerDown={handleResizePointerDown}
        onPointerMove={handleResizePointerMove}
        onPointerUp={handleResizePointerEnd}
        size="icon"
        title="?대┃ ?먮뒗 ?쒕옒洹몃줈 ?ъ씠?쒕컮 ?ш린 議곗젅"
        type="button"
        variant="outline"
      >
        {isNavbarCollapsed ? (
          <ChevronRight aria-hidden="true" />
        ) : (
          <ChevronLeft aria-hidden="true" />
        )}
      </Button>
      <aside className="statistics-navbar" aria-label="?꾨룞 愿由??ъ씠?쒕컮">
        {isChildListOpen || !activeChild ? (
          <section className="statistics-nav-section" aria-label="?꾨룞 ?곸꽭 ?덈궡">
            <div className="statistics-dashboard-disabled-card">
              <span className="statistics-dashboard-disabled-card__icon">
                <UserRound aria-hidden="true" />
              </span>
              <span className="statistics-dashboard-disabled-card__body">
                <strong>?꾨룞 ?좏깮 ?꾩슂</strong>
                <span>??쒕낫?쒕줈 ?대룞?섎㈃ ?듦퀎 硫붾돱媛 ?대┰?덈떎.</span>
              </span>
            </div>
          </section>
        ) : (
          <section
            className="statistics-nav-section statistics-child-profile-section"
            aria-label="?꾨룞 ?곸꽭"
          >
            <Card
              aria-label={`${activeChild.name} ?꾨룞 ?곸꽭 ?뺣낫`}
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
                  <span>?꾩옱 ?꾨룞</span>
                  <span className="statistics-child-profile-name">
                    {activeChild.name}
                    <Badge className="statistics-child-profile-badge" variant="outline">
                      {activeChild.gender}
                    </Badge>
                  </span>
                </span>
              </ChildProfileDetailSurface>

              <CardContent className="statistics-child-profile-content">
                <ChildProfileDetailSurface
                  detail={childDetails[1]}
                  isActive={activePopover?.id === childDetails[1]?.id}
                  isNavbarCollapsed={isNavbarCollapsed}
                  onActivate={openDetailPopover}
                  className="statistics-child-serial-card"
                  as="section"
                >
                  <span className="statistics-child-profile-fact__icon statistics-child-serial-card__icon">
                    <KeyRound aria-hidden="true" />
                  </span>
                  <span className="statistics-child-serial-card__body">
                    <span className="statistics-child-serial-card__label">
                      ?꾩떆 ?쒕━??踰덊샇
                    </span>
                    <strong title={activeChild.serialNumber || '?ㅼ젙 ??}>
                      {activeChild.serialNumber || '?ㅼ젙 ??}
                    </strong>
                    <span className="statistics-child-serial-card__validity">
                      ?좏슚湲곌컙{' '}
                      {activeChild.serialValidUntil
                        ? formatProfileDate(activeChild.serialValidUntil)
                        : '?ㅼ젙 ??}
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
                    detail={childDetails[3]}
                    isActive={activePopover?.id === childDetails[3]?.id}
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
                    detail={childDetails[5]}
                    isActive={activePopover?.id === childDetails[5]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                  />
                  <ChildProfileFact
                    detail={childDetails[6]}
                    isActive={activePopover?.id === childDetails[6]?.id}
                    isNavbarCollapsed={isNavbarCollapsed}
                    onActivate={openDetailPopover}
                    wide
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
                    <NotebookText />
                  </span>
                  <span>硫붾え</span>
                  <p>{activeChild.memo || '?깅줉??硫붾え媛 ?놁뒿?덈떎.'}</p>
                </ChildProfileDetailSurface>
              </CardContent>

              <CardFooter className="statistics-child-serial-actions">
                <Button
                  onClick={() => onOpenSerialModal(activeChild)}
                  size="sm"
                  type="button"
                  variant="outline"
                >
                  <KeyRound aria-hidden="true" />
                  ?꾩떆 ?쒕━??諛쒓툒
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
                    ?꾩떆 ?쒕━???먭린
                  </Button>
                ) : null}
              </CardFooter>
            </Card>
          </section>
        )}
        <section className="statistics-navbar-account" aria-label="濡쒓렇??怨꾩젙">
          <button
            aria-expanded={isAccountMenuOpen}
            aria-haspopup="menu"
            aria-label={`${profileName} 怨꾩젙 硫붾돱`}
            className="statistics-navbar-account__surface"
            onClick={handleAccountMenuToggle}
            title={profileName}
            type="button"
          >
            <span className="statistics-navbar-account__avatar" aria-hidden="true">
              {getProfileInitial(profileName)}
            </span>
            <span className="statistics-navbar-account__name">{profileName}</span>
            <ChevronDown
              aria-hidden="true"
              className={`statistics-navbar-account__chevron${
                isAccountMenuOpen ? ' is-open' : ''
              }`}
            />
          </button>
        </section>
      </aside>
      {isAccountMenuOpen ? (
        <div
          aria-label="怨꾩젙 硫붾돱"
          className={`statistics-navbar-account-menu${
            isNavbarCollapsed ? ' is-collapsed' : ' is-expanded'
          }`}
          role="menu"
        >
          <button
            className="statistics-navbar-account-menu__logout"
            onClick={handleAccountLogout}
            role="menuitem"
            type="button"
          >
            <LogOut aria-hidden="true" />
            <span>濡쒓렇?꾩썐</span>
          </button>
        </div>
      ) : null}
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

function getProfileInitial(profileName: string) {
  return profileName.trim().charAt(0).toUpperCase() || 'U';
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
      label: '?꾩옱 ?꾨룞',
      meta: activeChild.gender,
      value: activeChild.name,
    },
    {
      id: 'temporary-serial',
      icon: <KeyRound aria-hidden="true" />,
      label: '?꾩떆 ?쒕━??踰덊샇',
      meta: `?좏슚湲곌컙 ${
        activeChild.serialValidUntil
          ? formatProfileDate(activeChild.serialValidUntil)
          : '?ㅼ젙 ??
      }`,
      value: activeChild.serialNumber || '?ㅼ젙 ??,
    },
    {
      id: 'birth-date',
      icon: <Cake aria-hidden="true" />,
      label: '?앸뀈?붿씪',
      value: formatProfileDate(activeChild.birthDate),
    },
    {
      id: 'guardian',
      icon: <ShieldCheck aria-hidden="true" />,
      label: '蹂댄샇??,
      value: activeChild.guardianName || '-',
    },
    {
      id: 'registered-at',
      icon: <CalendarDays aria-hidden="true" />,
      label: '?깅줉?쇱옄',
      value: formatProfileDate(activeChild.registeredAt),
    },
    {
      id: 'external-serial',
      icon: <ScanBarcode aria-hidden="true" />,
      label: '?몃? ?쒕━??,
      value: activeChild.externalSerialNumber || '-',
    },
    {
      id: 'guardian-phone',
      icon: <Phone aria-hidden="true" />,
      label: '蹂댄샇???곕씫泥?,
      value: activeChild.guardianPhone || '-',
    },
    {
      id: 'memo',
      icon: <NotebookText aria-hidden="true" />,
      label: '硫붾え',
      value: activeChild.memo || '?깅줉??硫붾え媛 ?놁뒿?덈떎.',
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
      aria-label={`${detail.label} ?곸꽭 蹂닿린`}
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
      title={`${detail.label} ?곸꽭 蹂닿린`}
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
      aria-label={`${detail.label} ?곸꽭 ?뺣낫`}
      className={`statistics-child-profile-popover${
        serialActionChild ? ' has-actions' : ''
      }`}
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
            ?꾩떆 ?쒕━??諛쒓툒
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
              ?꾩떆 ?쒕━???먭린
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
