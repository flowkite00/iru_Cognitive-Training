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

const DEFAULT_ATTENTION_API_BASE_URL = 'http://10.0.2.2:8080/api/v1';

const createSnapshot = ({
  windows,
  summaries,
  lastEnqueuedAt,
  lastFlushAt,
  lastFlushMessage,
}: {
  windows: AttentionWindowPayload[];
  summaries: AttentionSummaryPayload[];
  lastEnqueuedAt: number | null;
  lastFlushAt: number | null;
  lastFlushMessage: string | null;
}) => ({
  pendingWindows: windows.length,
  pendingSummaries: summaries.length,
  lastEnqueuedAt,
  lastFlushAt,
  lastFlushMessage,
});

export const createHttpAttentionUploadClient = ({
  baseUrl = DEFAULT_ATTENTION_API_BASE_URL,
  fetchImpl = fetch,
}: {
  baseUrl?: string;
  fetchImpl?: typeof fetch;
} = {}): AttentionUploadClient => {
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
      const trainingSessionId =
        windows[0]?.training_session_id ?? summaries[0]?.training_session_id;

      if (!trainingSessionId || (windows.length === 0 && summaries.length === 0)) {
        lastFlushAt = Date.now();
        lastFlushMessage = 'no-attention-payloads';
        return {
          ok: true,
          uploadedWindows: 0,
          uploadedSummaries: 0,
          uploadedAtMs: lastFlushAt,
          message: lastFlushMessage,
        };
      }

      const response = await fetchImpl(
        `${baseUrl}/app/training-sessions/${encodeURIComponent(trainingSessionId)}/attention/batch`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            windows,
            summaries,
          }),
        },
      );

      lastFlushAt = Date.now();

      if (!response.ok) {
        lastFlushMessage = `attention-upload-failed status=${response.status}`;
        return {
          ok: false,
          uploadedWindows: 0,
          uploadedSummaries: 0,
          uploadedAtMs: lastFlushAt,
          message: lastFlushMessage,
        };
      }

      const uploadedWindows = windows.length;
      const uploadedSummaries = summaries.length;
      windows = [];
      summaries = [];
      lastFlushMessage =
        `attention-uploaded windows=${uploadedWindows} summaries=${uploadedSummaries}`;

      return {
        ok: true,
        uploadedWindows,
        uploadedSummaries,
        uploadedAtMs: lastFlushAt,
        message: lastFlushMessage,
      };
    },
    snapshot() {
      return createSnapshot({
        windows,
        summaries,
        lastEnqueuedAt,
        lastFlushAt,
        lastFlushMessage,
      });
    },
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
      return createSnapshot({
        windows,
        summaries,
        lastEnqueuedAt,
        lastFlushAt,
        lastFlushMessage,
      });
    },
  };
};
