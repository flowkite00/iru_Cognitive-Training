import type {
  AttentionSummaryPayload,
  AttentionWindowPayload,
} from '../../../entities/concentration';

export type AttentionPayloadBufferSnapshot = {
  pendingWindows: number;
  pendingSummaries: number;
  lastEnqueuedAt: number | null;
};

export type AttentionPayloadBuffer = {
  enqueueAttentionWindow: (payload: AttentionWindowPayload) => void;
  enqueueAttentionSummary: (payload: AttentionSummaryPayload) => void;
  drainWindows: () => AttentionWindowPayload[];
  drainSummaries: () => AttentionSummaryPayload[];
  snapshot: () => AttentionPayloadBufferSnapshot;
};

export const createAttentionPayloadBuffer = (): AttentionPayloadBuffer => {
  let windows: AttentionWindowPayload[] = [];
  let summaries: AttentionSummaryPayload[] = [];
  let lastEnqueuedAt: number | null = null;

  return {
    enqueueAttentionWindow(payload) {
      windows.push(payload);
      lastEnqueuedAt = Date.now();
    },
    enqueueAttentionSummary(payload) {
      summaries.push(payload);
      lastEnqueuedAt = Date.now();
    },
    drainWindows() {
      const drained = windows;
      windows = [];
      return drained;
    },
    drainSummaries() {
      const drained = summaries;
      summaries = [];
      return drained;
    },
    snapshot() {
      return {
        pendingWindows: windows.length,
        pendingSummaries: summaries.length,
        lastEnqueuedAt,
      };
    },
  };
};
