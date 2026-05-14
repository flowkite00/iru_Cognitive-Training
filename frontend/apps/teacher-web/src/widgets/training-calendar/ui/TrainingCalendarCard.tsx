import { Pencil, Trash2 } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import type { MouseEvent } from 'react';

import {
  isSameCalendarDay,
  type PlannedTrainingStatus,
  type TrainingCalendarMark,
} from '@/entities/statistics';
import { Calendar, Card as AppCard } from '@/shared/ui';

import './TrainingCalendarCard.css';

type TrainingCalendarCardProps = {
  calendarActionMarks?: TrainingCalendarMark[];
  calendarMarks: TrainingCalendarMark[];
  month: Date;
  onDeleteScheduledTraining?: (date: Date, status: PlannedTrainingStatus) => void;
  onEditScheduledTraining?: (date: Date, status: PlannedTrainingStatus) => void;
  onMonthChange: (month: Date) => void;
  onSelect: (date: Date) => void;
  selectedDate: Date;
};

type CalendarContextMenu = {
  date: Date;
  items: TrainingCalendarMark[];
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

const plannedStatusOrder: Record<PlannedTrainingStatus, number> = {
  center: 0,
  homework: 1,
};

export function TrainingCalendarCard({
  calendarActionMarks,
  calendarMarks,
  month,
  onDeleteScheduledTraining,
  onEditScheduledTraining,
  onMonthChange,
  onSelect,
  selectedDate,
}: TrainingCalendarCardProps) {
  const actionMarks = calendarActionMarks ?? calendarMarks;
  const menuRef = useRef<HTMLDivElement>(null);
  const [contextMenu, setContextMenu] = useState<CalendarContextMenu | null>(null);
  const scheduledActionMarks = useMemo(
    () =>
      actionMarks.filter(
        (mark): mark is TrainingCalendarMark & { plannedStatus: PlannedTrainingStatus } =>
          mark.status === 'untrained' && Boolean(mark.plannedStatus),
      ),
    [actionMarks],
  );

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
  }, [contextMenu]);

  const openScheduledContextMenu = (
    date: Date,
    event: MouseEvent<HTMLButtonElement>,
  ) => {
    const items = scheduledActionMarks
      .filter((mark) => isSameCalendarDay(mark.date, date))
      .sort(
        (left, right) =>
          plannedStatusOrder[left.plannedStatus] - plannedStatusOrder[right.plannedStatus],
      );

    if (items.length === 0) {
      return;
    }

    event.preventDefault();
    const cardRect = event.currentTarget
      .closest('.calendar-card')
      ?.getBoundingClientRect();
    const menuX = cardRect ? event.clientX - cardRect.left : event.clientX;
    const menuY = cardRect ? event.clientY - cardRect.top : event.clientY;

    setContextMenu({
      date,
      items,
      x: Math.max(12, Math.min(menuX, (cardRect?.width ?? window.innerWidth) - 220)),
      y: Math.max(12, Math.min(menuY, (cardRect?.height ?? window.innerHeight) - 180)),
    });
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

  return (
    <AppCard aria-label="학습 캘린더" className="calendar-card">
      <Calendar
        markedDates={calendarMarks}
        month={month}
        onDayContextMenu={(date, _mark, event) => openScheduledContextMenu(date, event)}
        onMonthChange={onMonthChange}
        onSelect={onSelect}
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
          {contextMenu.items.map((item) => {
            const status = item.plannedStatus;

            if (!status) {
              return null;
            }

            return (
              <div className="calendar-context-menu__group" key={status}>
                <span>{plannedStatusLabel[status]}</span>
                <button onClick={() => handleEdit(status)} role="menuitem" type="button">
                  <Pencil aria-hidden="true" size={16} />
                  수정
                </button>
                <button
                  className="calendar-context-menu__danger"
                  onClick={() => handleDelete(status)}
                  role="menuitem"
                  type="button"
                >
                  <Trash2 aria-hidden="true" size={16} />
                  삭제
                </button>
              </div>
            );
          })}
        </div>
      ) : null}
    </AppCard>
  );
}
