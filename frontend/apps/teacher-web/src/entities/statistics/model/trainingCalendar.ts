const centerAccent = 'var(--calendar-center-completed)';

export type TrainingDateStatus =
  | 'center'
  | 'homework'
  | 'inProgress'
  | 'incomplete'
  | 'untrained';
export type PlannedTrainingStatus = Extract<TrainingDateStatus, 'center' | 'homework'>;
export type PendingTrainingStatus = Extract<
  TrainingDateStatus,
  'inProgress' | 'incomplete' | 'untrained'
>;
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
  trainingAssignmentId?: number | null;
  plannedStatus?: PlannedTrainingStatus;
  status: TrainingDateStatus;
  trainingSessionId?: number | null;
};

const pendingTrainingMarkMeta = {
  inProgress: {
    color: centerAccent,
    label: '훈련 진행중',
  },
  incomplete: {
    color: centerAccent,
    label: '미완료',
    variant: 'ring',
  },
  untrained: {
    color: centerAccent,
    label: '훈련예정',
  },
} satisfies Record<PendingTrainingStatus, CalendarMarker>;

const completedTrainingMarkerMeta = {
  color: centerAccent,
  label: '훈련 완료',
} satisfies CalendarMarker;

const markerColorByTrainingStatus = {
  center: {
    completed: 'var(--calendar-center-completed)',
    incomplete: 'var(--calendar-center-incomplete)',
    inProgress: 'var(--calendar-center-progress)',
    untrained: 'var(--calendar-center-scheduled)',
  },
  homework: {
    completed: 'var(--calendar-homework-completed)',
    incomplete: 'var(--calendar-homework-incomplete)',
    inProgress: 'var(--calendar-homework-progress)',
    untrained: 'var(--calendar-homework-scheduled)',
  },
} satisfies Record<PlannedTrainingStatus, Record<'completed' | PendingTrainingStatus, string>>;

function getCalendarDayKey(date: Date) {
  return `${date.getFullYear()}-${date.getMonth()}-${date.getDate()}`;
}

function getCalendarMarkModeKey(mark: TrainingCalendarMark) {
  return mark.plannedStatus ?? mark.status;
}

function getCalendarEntryKey(mark: TrainingCalendarMark) {
  return `${getCalendarDayKey(mark.date)}:${getCalendarMarkModeKey(mark)}`;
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
  return createTrainingStatusCalendarMark(date, plannedStatus, status);
}

export function createTrainingStatusCalendarMark(
  date: Date,
  plannedStatus: PlannedTrainingStatus,
  status: PendingTrainingStatus,
): TrainingCalendarMark {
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
  const statusKey =
    statusMeta === completedTrainingMarkerMeta
      ? 'completed'
      : statusMeta === pendingTrainingMarkMeta.inProgress
        ? 'inProgress'
        : statusMeta === pendingTrainingMarkMeta.incomplete
          ? 'incomplete'
        : 'untrained';
  const statusLabel =
    statusMeta === completedTrainingMarkerMeta
      ? '완료'
      : statusMeta === pendingTrainingMarkMeta.inProgress
        ? '훈련중'
        : '훈련예정';

  const visibleStatusLabel =
    statusMeta === pendingTrainingMarkMeta.incomplete ? '미완료' : statusLabel;

  return {
    color: markerColorByTrainingStatus[plannedStatus][statusKey],
    label: `${modeLabel} ${visibleStatusLabel}`,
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

export function findCalendarMarkByPlannedStatus(
  date: Date,
  plannedStatus: PlannedTrainingStatus,
  marks: TrainingCalendarMark[],
) {
  return marks.find(
    (mark) => isSameCalendarDay(date, mark.date) && mark.plannedStatus === plannedStatus,
  );
}

export function mergeTrainingCalendarMarks(
  baseMarks: TrainingCalendarMark[],
  savedMarks: TrainingCalendarMark[],
) {
  const entryMap = new Map<string, TrainingCalendarMark>();
  const dayMap = new Map<string, TrainingCalendarMark[]>();

  [...baseMarks, ...savedMarks].forEach((mark) => {
    entryMap.set(getCalendarEntryKey(mark), mark);
  });

  entryMap.forEach((mark) => {
    const dayKey = getCalendarDayKey(mark.date);
    const dayMarks = dayMap.get(dayKey) ?? [];

    dayMarks.push(mark);
    dayMap.set(dayKey, dayMarks);
  });

  return Array.from(dayMap.values()).map((dayMarks) =>
    dayMarks
      .sort(compareCalendarMarksByMode)
      .reduce((previous, next) => mergeCalendarMark(previous, next)),
  );
}

function compareCalendarMarksByMode(left: TrainingCalendarMark, right: TrainingCalendarMark) {
  const modeOrder: Record<string, number> = {
    center: 0,
    homework: 1,
  };

  return (modeOrder[getCalendarMarkModeKey(left)] ?? 99) - (modeOrder[getCalendarMarkModeKey(right)] ?? 99);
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

  if (previous === 'incomplete' || next === 'incomplete') {
    return 'incomplete';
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
