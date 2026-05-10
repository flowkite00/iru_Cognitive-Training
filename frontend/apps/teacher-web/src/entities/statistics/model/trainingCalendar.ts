const flexPrimary = 'var(--primary)';
const flexAccent = 'var(--accent)';

export type TrainingDateStatus = 'center' | 'homework' | 'inProgress' | 'untrained';
export type CalendarMarkVariant = 'solid' | 'ring';

export type TrainingCalendarMark = {
  color: string;
  date: Date;
  label: string;
  status: TrainingDateStatus;
  variant?: CalendarMarkVariant;
};

export function isSameCalendarDay(left?: Date, right?: Date) {
  if (!left || !right) {
    return false;
  }

  return (
    left.getFullYear() === right.getFullYear() &&
    left.getMonth() === right.getMonth() &&
    left.getDate() === right.getDate()
  );
}

export function findCalendarMark(date: Date, marks: TrainingCalendarMark[]) {
  return marks.find((mark) => isSameCalendarDay(date, mark.date));
}

export function buildMonthlyTrainingMarks(month: Date): TrainingCalendarMark[] {
  const buildDate = (date: number) => new Date(month.getFullYear(), month.getMonth(), date);

  return [
    ...[4, 11, 18].map((date) => ({
      color: flexAccent,
      date: buildDate(date),
      label: '상담센터 훈련',
      status: 'center' as const,
    })),
    ...[5, 12, 28].map((date) => ({
      color: flexAccent,
      date: buildDate(date),
      label: '숙제 훈련',
      status: 'homework' as const,
      variant: 'ring' as const,
    })),
    ...[6, 13].map((date) => ({
      color: flexPrimary,
      date: buildDate(date),
      label: '훈련 진행중',
      status: 'inProgress' as const,
    })),
    ...[20, 27].map((date) => ({
      color: flexPrimary,
      date: buildDate(date),
      label: '훈련 미진행',
      status: 'untrained' as const,
      variant: 'ring' as const,
    })),
  ];
}
