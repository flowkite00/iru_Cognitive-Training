import type {
  AttentionSummaryPayload,
  AttentionWindowPayload,
} from '../../../entities/concentration';

export type AttentionUploadResult = {
  ok: boolean;
  uploadedWindows: number;
  uploadedSummaries: number;
  uploadedAtMs: number;
  message: string;
};

export type AttentionUploadClient = {
  enqueueAttentionWindow: (payload: AttentionWindowPayload) => void;
  enqueueAttentionSummary: (payload: AttentionSummaryPayload) => void;
  flushAttentionWindows: () => Promise<AttentionUploadResult>;
  snapshot: () => {
    pendingWindows: number;
    pendingSummaries: number;
    lastEnqueuedAt: number | null;
    lastFlushAt: number | null;
    lastFlushMessage: string | null;
  };
};

export const createMockAttentionUploadClient = (): AttentionUploadClient => {
  let windows: AttentionWindowPayload[] = [];
  let summaries: AttentionSummaryPayload[] = [];
  let lastEnqueuedAt: number | null = null;
  let lastFlushAt: number | null = null;
  let lastFlushMessage: string | null = null;

  return {
    enqueueAttentionWindow(payload) {
      windows.push(payload);
      lastEnqueuedAt = Date.now();
    },
    enqueueAttentionSummary(payload) {
      summaries.push(payload);
      lastEnqueuedAt = Date.now();
    },
    async flushAttentionWindows() {
      const uploadedWindows = windows.length;
      const uploadedSummaries = summaries.length;
      windows = [];
      summaries = [];
      lastFlushAt = Date.now();
      lastFlushMessage = `mock-buffer-flushed windows=${uploadedWindows} summaries=${uploadedSummaries}`;

      return {
        ok: true,
        uploadedWindows,
        uploadedSummaries,
        uploadedAtMs: lastFlushAt,
        message: lastFlushMessage,
      };
    },
    snapshot() {
      return {
        pendingWindows: windows.length,
        pendingSummaries: summaries.length,
        lastEnqueuedAt,
        lastFlushAt,
        lastFlushMessage,
      };
    },
  };
};
