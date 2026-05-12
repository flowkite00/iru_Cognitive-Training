const flexPrimary = 'var(--primary)';
const flexAccent = 'var(--accent)';

export type TrainingDateStatus = 'center' | 'homework' | 'inProgress' | 'untrained';
export type PlannedTrainingStatus = Extract<TrainingDateStatus, 'center' | 'homework'>;
export type PendingTrainingStatus = Extract<TrainingDateStatus, 'inProgress' | 'untrained'>;
export type CalendarMarkVariant = 'solid' | 'ring';

export type TrainingCalendarMark = {
  color: string;
  date: Date;
  label: string;
  plannedStatus?: PlannedTrainingStatus;
  status: TrainingDateStatus;
  trainingSessionId?: number | null;
  variant?: CalendarMarkVariant;
};

const plannedTrainingMarkMeta = {
  center: {
    color: flexAccent,
    label: '상담센터 훈련',
  },
  homework: {
    color: flexAccent,
    label: '숙제 훈련',
    variant: 'ring' as const,
  },
} satisfies Record<
  PlannedTrainingStatus,
  Pick<TrainingCalendarMark, 'color' | 'label' | 'variant'>
>;

const pendingTrainingMarkMeta = {
  inProgress: {
    color: flexPrimary,
    label: '훈련 진행중',
  },
  untrained: {
    color: flexPrimary,
    label: '훈련 미진행',
    variant: 'ring' as const,
  },
} satisfies Record<
  PendingTrainingStatus,
  Pick<TrainingCalendarMark, 'color' | 'label' | 'variant'>
>;

function getCalendarDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function normalizeCalendarDate(date: Date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function createTrainingCalendarMark(
  date: Date,
  status: PlannedTrainingStatus,
): TrainingCalendarMark {
  const meta = plannedTrainingMarkMeta[status];

  return {
    ...meta,
    date: normalizeCalendarDate(date),
    plannedStatus: status,
    status,
  };
}

export function createPendingTrainingCalendarMark(
  date: Date,
  plannedStatus: PlannedTrainingStatus,
  isTrainingInProgress: boolean,
): TrainingCalendarMark {
  const status: PendingTrainingStatus = isTrainingInProgress ? 'inProgress' : 'untrained';
  const meta = pendingTrainingMarkMeta[status];

  return {
    ...meta,
    date: normalizeCalendarDate(date),
    plannedStatus,
    status,
  };
}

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

export function mergeTrainingCalendarMarks(
  baseMarks: TrainingCalendarMark[],
  savedMarks: TrainingCalendarMark[],
) {
  const savedDateKeys = new Set(savedMarks.map((mark) => getCalendarDayKey(mark.date)));

  return [
    ...baseMarks.filter((mark) => !savedDateKeys.has(getCalendarDayKey(mark.date))),
    ...savedMarks,
  ];
}

export function buildMonthlyTrainingMarks(month: Date): TrainingCalendarMark[] {
  const buildDate = (date: number) => new Date(month.getFullYear(), month.getMonth(), date);

  return [
    ...[4, 11, 18].map((date) => createTrainingCalendarMark(buildDate(date), 'center')),
    ...[5, 12, 28].map((date) => createTrainingCalendarMark(buildDate(date), 'homework')),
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
