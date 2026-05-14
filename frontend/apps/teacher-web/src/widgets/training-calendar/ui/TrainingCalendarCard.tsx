import type { TrainingCalendarMark } from '@/entities/statistics';
import { Calendar, Card as AppCard } from '@/shared/ui';

import './TrainingCalendarCard.css';

type TrainingCalendarCardProps = {
  calendarMarks: TrainingCalendarMark[];
  month: Date;
  onMonthChange: (month: Date) => void;
  onSelect: (date: Date) => void;
  selectedDate: Date;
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

export function TrainingCalendarCard({
  calendarMarks,
  month,
  onMonthChange,
  onSelect,
  selectedDate,
}: TrainingCalendarCardProps) {
  return (
    <AppCard aria-label="학습 캘린더" className="calendar-card">
      <Calendar
        markedDates={calendarMarks}
        month={month}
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
    </AppCard>
  );
}
