import type { ChildId } from '../child';

export type SessionId = string;

export type SessionStatus =
  | 'idle'
  | 'starting'
  | 'active'
  | 'paused'
  | 'completed'
  | 'failed';

export type ActivityKind =
  | 'camera-observation'
  | 'training-game'
  | 'baseline'
  | 'free-play';

export type SessionRef = {
  childId: ChildId;
  endedAt?: string;
  sessionId: SessionId;
  startedAt: string;
  status: SessionStatus;
};
