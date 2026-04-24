import type { ChildId } from '../child';
import type { SessionId } from '../session';

export type ObservationSource = 'camera' | 'touch' | 'motion' | 'system';

export type ObservationKind =
  | 'frame-summary'
  | 'attention-signal'
  | 'interaction'
  | 'session-lifecycle';

export type ObservationRecord<TPayload = Record<string, unknown>> = {
  capturedAt: string;
  childId: ChildId;
  kind: ObservationKind;
  observationId: string;
  payload: TPayload;
  sessionId: SessionId;
  source: ObservationSource;
};
