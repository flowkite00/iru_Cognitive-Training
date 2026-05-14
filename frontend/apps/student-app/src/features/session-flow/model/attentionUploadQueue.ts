import { uploadAttentionSession } from './attentionUploadClient';
import {
  getPendingAttentionUploads,
  recordPendingAttentionUploadAttempt,
  removePendingAttentionUpload,
} from './store';

export type AttentionUploadFlushResult = {
  attempted: number;
  failed: number;
  skipped: number;
  succeeded: number;
};

const BASE_RETRY_DELAY_MS = 15_000;
const MAX_RETRY_DELAY_MS = 5 * 60_000;

let currentFlushPromise: Promise<AttentionUploadFlushResult> | null = null;

export async function flushPendingAttentionUploads({
  force = false,
}: { force?: boolean } = {}): Promise<AttentionUploadFlushResult> {
  if (currentFlushPromise) {
    const currentResult = await currentFlushPromise;
    const pendingUploads = getPendingAttentionUploads();

    if (!hasFlushableUploads(pendingUploads, force)) {
      return currentResult;
    }

    const nextResult = await flushPendingAttentionUploads({ force });
    return mergeFlushResults(currentResult, nextResult);
  }

  currentFlushPromise = flushPendingAttentionUploadsOnce(force).finally(() => {
    currentFlushPromise = null;
  });

  return currentFlushPromise;
}

async function flushPendingAttentionUploadsOnce(
  force: boolean,
): Promise<AttentionUploadFlushResult> {
  let attempted = 0;
  let failed = 0;
  let skipped = 0;
  let succeeded = 0;

  const now = Date.now();
  const uploads = getPendingAttentionUploads();

  for (const upload of uploads) {
    if (!force && !isRetryDue(upload.lastTriedAtMs, upload.retryCount, now)) {
      skipped += 1;
      continue;
    }

    attempted += 1;
    recordPendingAttentionUploadAttempt(upload.id);

    try {
      const result = await uploadAttentionSession(upload.payload);

      if (result.ok) {
        removePendingAttentionUpload(upload.id);
        succeeded += 1;
      } else {
        failed += 1;
      }
    } catch (error) {
      console.warn('[student-app] failed to flush pending attention upload', {
        error,
        uploadId: upload.id,
      });
      failed += 1;
    }
  }

  return {
    attempted,
    failed,
    skipped,
    succeeded,
  };
}

function hasFlushableUploads(
  uploads: ReturnType<typeof getPendingAttentionUploads>,
  force: boolean,
) {
  if (uploads.length === 0) {
    return false;
  }

  if (force) {
    return true;
  }

  const now = Date.now();

  return uploads.some(upload =>
    isRetryDue(upload.lastTriedAtMs, upload.retryCount, now),
  );
}

function mergeFlushResults(
  first: AttentionUploadFlushResult,
  second: AttentionUploadFlushResult,
): AttentionUploadFlushResult {
  return {
    attempted: first.attempted + second.attempted,
    failed: first.failed + second.failed,
    skipped: first.skipped + second.skipped,
    succeeded: first.succeeded + second.succeeded,
  };
}

function isRetryDue(
  lastTriedAtMs: number | null,
  retryCount: number,
  now: number,
) {
  if (lastTriedAtMs == null) {
    return true;
  }

  const delayMs = Math.min(
    BASE_RETRY_DELAY_MS * (2 ** Math.max(0, retryCount - 1)),
    MAX_RETRY_DELAY_MS,
  );

  return now - lastTriedAtMs >= delayMs;
}
