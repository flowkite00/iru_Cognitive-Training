const flexProgress = 'var(--calendar-in-progress)';
const flexAccent = 'var(--accent)';
const flexComplete = 'var(--calendar-completed)';
const flexUntrained = 'var(--calendar-untrained)';
const homeworkAccent = 'var(--chart-5)';

export type TrainingDateStatus = 'center' | 'homework' | 'inProgress' | 'untrained';
export type PlannedTrainingStatus = Extract<TrainingDateStatus, 'center' | 'homework'>;
export type PendingTrainingStatus = Extract<TrainingDateStatus, 'inProgress' | 'untrained'>;
export type CalendarMarkVariant = 'solid' | 'ring' | 'soft';
export type CalendarMarker = {
  color: string;
  label: string;
  variant?: CalendarMarkVariant;
};

export type TrainingCalendarMark = {
  date: Date;
  label: string;
  markers: CalendarMarker[];
  plannedStatus?: PlannedTrainingStatus;
  status: TrainingDateStatus;
  trainingSessionId?: number | null;
};

const plannedTrainingMarkMeta = {
  center: {
    color: flexAccent,
    label: '상담센터 훈련',
  },
  homework: {
    color: homeworkAccent,
    label: '숙제 훈련',
    variant: 'ring' as const,
  },
} satisfies Record<PlannedTrainingStatus, CalendarMarker>;

const pendingTrainingMarkMeta = {
  inProgress: {
    color: flexProgress,
    label: '훈련 진행중',
  },
  untrained: {
    color: flexUntrained,
    label: '훈련예정',
    variant: 'ring' as const,
  },
} satisfies Record<PendingTrainingStatus, CalendarMarker>;

const completedTrainingMarkerMeta = {
  color: flexComplete,
  label: '훈련 완료',
} satisfies CalendarMarker;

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
  const statusMarker = createStatusMarker(status, completedTrainingMarkerMeta);

  return {
    date: normalizeCalendarDate(date),
    label: statusMarker.label,
    markers: [statusMarker],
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
  const pendingMeta = pendingTrainingMarkMeta[status];
  const statusMarker = createStatusMarker(plannedStatus, pendingMeta);

  return {
    date: normalizeCalendarDate(date),
    label: statusMarker.label,
    markers: [statusMarker],
    plannedStatus,
    status,
  };
}

function createStatusMarker(
  plannedStatus: PlannedTrainingStatus,
  statusMeta: CalendarMarker,
): CalendarMarker {
  const modeLabel = plannedStatus === 'center' ? '센터' : '숙제';
  const statusLabel =
    statusMeta === completedTrainingMarkerMeta
      ? '완료'
      : statusMeta === pendingTrainingMarkMeta.inProgress
        ? '훈련중'
        : '훈련예정';

  return {
    color: plannedTrainingMarkMeta[plannedStatus].color,
    label: `${modeLabel} ${statusLabel}`,
    variant:
      statusMeta === pendingTrainingMarkMeta.inProgress ? 'soft' : statusMeta.variant,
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
  const markMap = new Map<string, TrainingCalendarMark>();

  [...baseMarks, ...savedMarks].forEach((mark) => {
    const key = getCalendarDayKey(mark.date);
    const previous = markMap.get(key);

    markMap.set(key, previous ? mergeCalendarMark(previous, mark) : mark);
  });

  return Array.from(markMap.values());
}

function mergeCalendarMark(
  previous: TrainingCalendarMark,
  next: TrainingCalendarMark,
): TrainingCalendarMark {
  return {
    ...next,
    date: normalizeCalendarDate(next.date),
    label: [previous.label, next.label].filter(Boolean).join(', '),
    markers: [...previous.markers, ...next.markers],
    plannedStatus: next.plannedStatus ?? previous.plannedStatus,
    status: getMergedTrainingStatus(previous.status, next.status),
    trainingSessionId: next.trainingSessionId ?? previous.trainingSessionId,
  };
}

function getMergedTrainingStatus(
  previous: TrainingDateStatus,
  next: TrainingDateStatus,
): TrainingDateStatus {
  if (previous === 'inProgress' || next === 'inProgress') {
    return 'inProgress';
  }

  if (previous === 'untrained' || next === 'untrained') {
    return 'untrained';
  }

  return next;
}

export function buildMonthlyTrainingMarks(month: Date): TrainingCalendarMark[] {
  const buildDate = (date: number) => new Date(month.getFullYear(), month.getMonth(), date);

  return [
    ...[4, 11, 18].map((date) => createTrainingCalendarMark(buildDate(date), 'center')),
    ...[5, 12, 28].map((date) => createTrainingCalendarMark(buildDate(date), 'homework')),
    ...[6, 13].map((date) => createPendingTrainingCalendarMark(buildDate(date), 'center', true)),
    ...[20, 27].map((date) =>
      createPendingTrainingCalendarMark(buildDate(date), 'homework', false),
    ),
  ];
}
