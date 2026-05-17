import { Eye, Info, Pencil, PlusCircle, Trash2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import type { MouseEvent } from 'react';

import {
  isSameCalendarDay,
  type PlannedTrainingStatus,
  type TrainingCalendarMark,
} from '@/entities/statistics';
import { Calendar, Card as AppCard } from '@/shared/ui';

import './TrainingCalendarCard.css';

type TrainingMenuState =
  | 'completed'
  | 'empty'
  | 'inProgress'
  | 'incomplete'
  | 'untrained';

type TrainingMenuItem = {
  mark?: TrainingCalendarMark;
  plannedStatus: PlannedTrainingStatus;
  state: TrainingMenuState;
};

type TrainingCalendarCardProps = {
  calendarActionMarks?: TrainingCalendarMark[];
  calendarContextMenu?: CalendarContextMenu | null;
  calendarMarks: TrainingCalendarMark[];
  month: Date;
  onCalendarContextMenuChange?: (contextMenu: CalendarContextMenu | null) => void;
  onCreateScheduledTraining?: (date: Date, status: PlannedTrainingStatus) => void;
  onDeleteScheduledTraining?: (date: Date, status: PlannedTrainingStatus) => void;
  onEditScheduledTraining?: (date: Date, status: PlannedTrainingStatus) => void;
  onMonthChange: (month: Date) => void;
  onSelect: (date: Date) => void;
  onViewTrainingResult?: (mark: TrainingCalendarMark) => void;
  selectOnDayClick?: boolean;
  selectedDate: Date;
};

type CalendarContextMenu = {
  date: Date;
  x: number;
  y: number;
};

const legendItems = [
  ['center-completed', '센터 완료'],
  ['center-progress', '센터 훈련중'],
  ['center-untrained', '센터 훈련예정'],
  ['center-incomplete', '센터 미완료'],
  ['homework-completed', '숙제 완료'],
  ['homework-progress', '숙제 훈련중'],
  ['homework-untrained', '숙제 훈련예정'],
  ['homework-incomplete', '숙제 미완료'],
] as const;

const plannedStatusLabel: Record<PlannedTrainingStatus, string> = {
  center: '센터 훈련',
  homework: '숙제 훈련',
};

const plannedStatusOrder: PlannedTrainingStatus[] = ['center', 'homework'];

const trainingStatusPriority: Record<TrainingMenuState, number> = {
  completed: 0,
  inProgress: 1,
  incomplete: 2,
  untrained: 3,
  empty: 4,
};

export function TrainingCalendarCard({
  calendarActionMarks,
  calendarContextMenu,
  calendarMarks,
  month,
  onCalendarContextMenuChange,
  onCreateScheduledTraining,
  onDeleteScheduledTraining,
  onEditScheduledTraining,
  onMonthChange,
  onSelect,
  onViewTrainingResult,
  selectOnDayClick = true,
  selectedDate,
}: TrainingCalendarCardProps) {
  const actionMarks = calendarActionMarks ?? calendarMarks;
  const menuRef = useRef<HTMLDivElement>(null);
  const [internalContextMenu, setInternalContextMenu] =
    useState<CalendarContextMenu | null>(null);
  const isContextMenuControlled = onCalendarContextMenuChange !== undefined;
  const contextMenu = isContextMenuControlled
    ? (calendarContextMenu ?? null)
    : internalContextMenu;
  const setContextMenu = isContextMenuControlled
    ? onCalendarContextMenuChange
    : setInternalContextMenu;

  useEffect(() => {
    if (!contextMenu) {
      return;
    }

    const handlePointerDown = (event: PointerEvent) => {
      if (menuRef.current?.contains(event.target as Node)) {
        return;
      }

      setContextMenu(null);
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setContextMenu(null);
      }
    };

    window.addEventListener('pointerdown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [contextMenu, setContextMenu]);

  const openCalendarContextMenu = (
    date: Date,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
    event.stopPropagation();

    const cardRect = event.currentTarget
      .closest('.calendar-card')
      ?.getBoundingClientRect();
    const menuX = cardRect ? event.clientX - cardRect.left : event.clientX;
    const menuY = cardRect ? event.clientY - cardRect.top : event.clientY;

    setContextMenu({
      date,
      x: Math.max(12, Math.min(menuX, (cardRect?.width ?? window.innerWidth) - 220)),
      y: Math.max(12, Math.min(menuY, (cardRect?.height ?? window.innerHeight) - 220)),
    });
  };

  const handleCreate = (status: PlannedTrainingStatus) => {
    if (!contextMenu) {
      return;
    }

    onCreateScheduledTraining?.(contextMenu.date, status);
    setContextMenu(null);
  };

  const handleEdit = (status: PlannedTrainingStatus) => {
    if (!contextMenu) {
      return;
    }

    onEditScheduledTraining?.(contextMenu.date, status);
    setContextMenu(null);
  };

  const handleDelete = (status: PlannedTrainingStatus) => {
    if (!contextMenu) {
      return;
    }

    onDeleteScheduledTraining?.(contextMenu.date, status);
    setContextMenu(null);
  };

  const handleViewResult = (item: TrainingMenuItem) => {
    if (!item.mark) {
      return;
    }

    onViewTrainingResult?.(item.mark);
    setContextMenu(null);
  };

  return (
    <AppCard aria-label="학습 캘린더" className="calendar-card">
      <Calendar
        markedDates={calendarMarks}
        month={month}
        onDayClick={(date, _mark, event) => openCalendarContextMenu(date, event)}
        onDayContextMenu={(date, _mark, event) => openCalendarContextMenu(date, event)}
        onMonthChange={onMonthChange}
        onSelect={onSelect}
        selectOnDayClick={selectOnDayClick}
        selected={selectedDate}
      />
      <div className="calendar-legend" aria-label="캘린더 표시 설명">
        {legendItems.map(([variant, label]) => (
          <span className="calendar-legend__item" key={variant}>
            <span className={`calendar-legend__badge calendar-legend__badge--${variant}`} />
            {label}
          </span>
        ))}
      </div>
      {contextMenu ? (
        <div
          aria-label="훈련 일정 메뉴"
          className="calendar-context-menu"
          ref={menuRef}
          role="menu"
          style={{ left: contextMenu.x, top: contextMenu.y }}
        >
          {createTrainingMenuItems(contextMenu.date, actionMarks).map((item) => (
            <div className="calendar-context-menu__group" key={item.plannedStatus}>
              <span>{plannedStatusLabel[item.plannedStatus]}</span>
              {item.state === 'empty' ? (
                <button
                  onClick={() => handleCreate(item.plannedStatus)}
                  role="menuitem"
                  type="button"
                >
                  <PlusCircle aria-hidden="true" size={16} />
                  훈련 설정
                </button>
              ) : null}
              {item.state === 'untrained' ? (
                <>
                  <button
                    onClick={() => handleEdit(item.plannedStatus)}
                    role="menuitem"
                    type="button"
                  >
                    <Pencil aria-hidden="true" size={16} />
                    수정
                  </button>
                  <button
                    className="calendar-context-menu__danger"
                    onClick={() => handleDelete(item.plannedStatus)}
                    role="menuitem"
                    type="button"
                  >
                    <Trash2 aria-hidden="true" size={16} />
                    삭제
                  </button>
                </>
              ) : null}
              {item.state === 'completed' ? (
                <button onClick={() => handleViewResult(item)} role="menuitem" type="button">
                  <Eye aria-hidden="true" size={16} />
                  결과 보러가기
                </button>
              ) : null}
              {item.state === 'inProgress' ? (
                <p className="calendar-context-menu__message">
                  <Info aria-hidden="true" size={16} />
                  아동이 열심히 훈련중이에요
                </p>
              ) : null}
              {item.state === 'incomplete' ? (
                <p className="calendar-context-menu__message">
                  <Info aria-hidden="true" size={16} />
                  아동이 훈련을 마치지 못했어요
                </p>
              ) : null}
            </div>
          ))}
        </div>
      ) : null}
    </AppCard>
  );
}

function createTrainingMenuItems(
  date: Date,
  marks: TrainingCalendarMark[],
): TrainingMenuItem[] {
  return plannedStatusOrder.map((plannedStatus) => {
    const mark = marks
      .filter((candidate) => isMenuMarkForStatus(candidate, date, plannedStatus))
      .map((candidate) => ({
        mark: candidate,
        state: getMenuState(candidate),
      }))
      .sort(
        (left, right) =>
          trainingStatusPriority[left.state] - trainingStatusPriority[right.state],
      )[0];

    return {
      mark: mark?.mark,
      plannedStatus,
      state: mark?.state ?? 'empty',
    };
  });
}

function isMenuMarkForStatus(
  mark: TrainingCalendarMark,
  date: Date,
  plannedStatus: PlannedTrainingStatus,
) {
  if (!isSameCalendarDay(mark.date, date)) {
    return false;
  }

  if (mark.plannedStatus) {
    return mark.plannedStatus === plannedStatus;
  }

  return mark.status === plannedStatus;
}

function getMenuState(mark: TrainingCalendarMark): TrainingMenuState {
  if (mark.status === 'center' || mark.status === 'homework') {
    return 'completed';
  }

  return mark.status;
}
