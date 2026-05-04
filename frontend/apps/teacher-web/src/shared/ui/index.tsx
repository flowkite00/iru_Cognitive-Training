import { faChevronLeft, faChevronRight } from '@fortawesome/free-solid-svg-icons';
import { FontAwesomeIcon } from '@fortawesome/react-fontawesome';
import { useState } from 'react';
import type { ButtonHTMLAttributes, CSSProperties, HTMLAttributes } from 'react';

import './styles.css';

type ClassValue = string | false | null | undefined;

function cn(...classes: ClassValue[]) {
  return classes.filter(Boolean).join(' ');
}

type CardProps = HTMLAttributes<HTMLDivElement>;

export function Card({ className, ...props }: CardProps) {
  return <div className={cn('ui-card', className)} {...props} />;
}

type ButtonVariant = 'default' | 'outline' | 'ghost' | 'secondary';
type ButtonSize = 'default' | 'sm' | 'lg' | 'icon';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  size?: ButtonSize;
  variant?: ButtonVariant;
};

export function Button({
  className,
  size = 'default',
  type = 'button',
  variant = 'default',
  ...props
}: ButtonProps) {
  return (
    <button
      className={cn('ui-button', `ui-button--${variant}`, `ui-button--${size}`, className)}
      type={type}
      {...props}
    />
  );
}

type BadgeVariant = 'default' | 'secondary' | 'outline';

type BadgeProps = HTMLAttributes<HTMLSpanElement> & {
  variant?: BadgeVariant;
};

export function Badge({ className, variant = 'default', ...props }: BadgeProps) {
  return <span className={cn('ui-badge', `ui-badge--${variant}`, className)} {...props} />;
}

const weekdays = ['일', '월', '화', '수', '목', '금', '토'];

const monthFormatter = new Intl.DateTimeFormat('ko-KR', {
  month: 'long',
  year: 'numeric',
});

type CalendarProps = Omit<HTMLAttributes<HTMLDivElement>, 'onSelect'> & {
  markedDates?: CalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect?: (date: Date) => void;
  selected?: Date;
};

type CalendarMark = {
  color: string;
  date: Date;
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
        <h2 className="ui-calendar__caption">{monthFormatter.format(month)}</h2>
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

          return (
            <button
              aria-label={`${monthFormatter.format(day)} ${day.getDate()}일`}
              aria-pressed={isSelected}
              className={cn(
                'ui-calendar__day',
                isOutside && 'ui-calendar__day--outside',
                isToday && 'ui-calendar__day--today',
                markedDate && !isOutside && 'ui-calendar__day--marked',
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
              style={
                markedDate
                  ? ({ '--calendar-mark-color': markedDate.color } as CSSProperties)
                  : undefined
              }
              type="button"
            >
              <span>{day.getDate()}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
