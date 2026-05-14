import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import type { CSSProperties, HTMLAttributes } from 'react';

import { Button } from './button';
import { Typography } from './typography';

import { cn } from '@/shared/lib/utils';

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

const monthFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  year: 'numeric',
});

export type CalendarMark = {
  date: Date;
  label?: string;
  color?: string;
  markers?: Array<{
    color: string;
    label?: string;
    variant?: 'solid' | 'ring';
  }>;
  variant?: 'solid' | 'ring';
};

type CalendarProps = Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> & {
  markedDates?: CalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect?: (date: Date) => void;
  selected?: Date;
};

function getMonthDays(month: Date) {
  const year = month.getFullYear();
  const monthIndex = month.getMonth();
  const firstDay = new Date(year, monthIndex, 1).getDay();

  return Array.from({ length: 42 }, (_, index) => new Date(year, monthIndex, index - firstDay + 1));
}

function isSameDay(left?: Date, right?: Date) {
  if (!left || !right) {
    return false;
  }

  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

function getMarkedDate(day: Date, markedDates: CalendarMark[]) {
  return markedDates.find((markedDate) => isSameDay(day, markedDate.date));
}

function getDisplayMarkers(mark?: CalendarMark) {
  if (!mark) {
    return [];
  }

  if (mark.markers?.length) {
    return mark.markers;
  }

  if (!mark.color) {
    return [];
  }

  return [{ color: mark.color, label: mark.label, variant: mark.variant }];
}

function getTrainingTypeMarkers(markers: ReturnType<typeof getDisplayMarkers>) {
  const markerMap = new Map<string, (typeof markers)[number]>();

  markers.forEach((marker) => {
    const label = toTrainingTypeLabel(marker.label);

    if (label && !markerMap.has(label)) {
      markerMap.set(label, { ...marker, label });
    }
  });

  return Array.from(markerMap.values());
}

function toTrainingTypeLabel(label?: string) {
  if (!label) {
    return null;
  }

  if (label.includes('상담센터')) {
    return '상담센터';
  }

  if (label.includes('숙제')) {
    return '숙제';
  }

  return null;
}

export function Calendar({
  className,
  markedDates = [],
  month,
  onMonthChange,
  onSelect,
  selected,
  ...props
}: CalendarProps) {
  const days = getMonthDays(month);
  const [rippleDayTime, setRippleDayTime] = useState<number | null>(null);
  const today = new Date();

  const moveMonth = (offset: number) => {
    onMonthChange(new Date(month.getFullYear(), month.getMonth() + offset, 1));
  };

  const selectDay = (day: Date) => {
    const dayTime = day.getTime();

    setRippleDayTime(null);
    window.requestAnimationFrame(() => setRippleDayTime(dayTime));
    onSelect?.(day);
  };

  return (
    <div className={cn('ui-calendar', className)} {...props}>
      <div className="ui-calendar__header">
        <Button
          aria-label="이전 달"
          className="ui-calendar__nav-button"
          onClick={() => moveMonth(-1)}
          size="icon"
          variant="outline"
        >
          <FontAwesomeIcon aria-hidden="true" icon={faChevronLeft} />
        </Button>
        <Typography as="h2" className="ui-calendar__caption" variant="h2">
          {monthFormatter.format(month)}
        </Typography>
        <Button
          aria-label="다음 달"
          className="ui-calendar__nav-button"
          onClick={() => moveMonth(1)}
          size="icon"
          variant="outline"
        >
          <FontAwesomeIcon aria-hidden="true" icon={faChevronRight} />
        </Button>
      </div>

      <div className="ui-calendar__weekdays" aria-hidden="true">
        {weekdays.map((weekday) => (
          <span key={weekday}>{weekday}</span>
        ))}
      </div>

      <div className="ui-calendar__grid">
        {days.map((day) => {
          const dayTime = day.getTime();
          const isOutside = day.getMonth() !== month.getMonth();
          const isSelected = isSameDay(day, selected);
          const isToday = isSameDay(day, today);
          const markedDate = getMarkedDate(day, markedDates);
          const displayMarkers = !isOutside ? getDisplayMarkers(markedDate) : [];
          const trainingTypeMarkers = getTrainingTypeMarkers(displayMarkers);
          const markLabel = markedDate && !isOutside ? `, ${markedDate.label ?? '표시됨'}` : '';

          return (
            <button
              aria-label={`${monthFormatter.format(day)} ${day.getDate()}일${markLabel}`}
              aria-pressed={isSelected}
              className={cn(
                'ui-calendar__day',
                isOutside && 'ui-calendar__day--outside',
                isToday && 'ui-calendar__day--today',
                displayMarkers.length > 0 && 'ui-calendar__day--marked',
                isSelected && 'ui-calendar__day--selected',
                rippleDayTime === dayTime && 'ui-calendar__day--ripple',
              )}
              key={day.toISOString()}
              onAnimationEnd={() => {
                if (rippleDayTime === dayTime) {
                  setRippleDayTime(null);
                }
              }}
              onClick={() => selectDay(day)}
              type="button"
            >
              <span className="ui-calendar__day-number">{day.getDate()}</span>
              {trainingTypeMarkers.length > 0 ? (
                <span aria-hidden="true" className="ui-calendar__marker-lines">
                  {trainingTypeMarkers.map((marker, index) => (
                    <span
                      className={cn(
                        'ui-calendar__marker-line',
                        marker.variant === 'ring' && 'ui-calendar__marker-line--ring',
                      )}
                      key={`${day.toISOString()}-${marker.label}-${index}`}
                      style={{ '--calendar-mark-color': marker.color } as CSSProperties}
                    >
                      {marker.label}
                    </span>
                  ))}
                </span>
              ) : displayMarkers.length > 0 ? (
                <span aria-hidden="true" className="ui-calendar__markers">
                  {displayMarkers.map((marker, index) => (
                    <span
                      className={cn(
                        'ui-calendar__marker',
                        marker.variant === 'ring' && 'ui-calendar__marker--ring',
                      )}
                      key={`${day.toISOString()}-${marker.color}-${marker.variant ?? 'solid'}-${index}`}
                      style={{ '--calendar-mark-color': marker.color } as CSSProperties}
                    />
                  ))}
                </span>
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
