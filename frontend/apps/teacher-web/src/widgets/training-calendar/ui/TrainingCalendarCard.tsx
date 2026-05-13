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
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--center" />
          상담센터
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--homework" />
          숙제
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--completed" />
          완료
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--in-progress" />
          진행중
        </span>
        <span className="calendar-legend__item">
          <span className="calendar-legend__dot calendar-legend__dot--untrained" />
          미진행
        </span>
      </div>
    </AppCard>
  );
}
