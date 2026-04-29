import { apiRequest } from './client'

export type AttentionPayload = Record<string, unknown>

export type AttentionBatchRequest = {
  samples: AttentionPayload[]
  summaries: AttentionPayload[]
  windows: AttentionPayload[]
}

export type AttentionBatchResponse = {
  savedSamples: number
  savedSummaries: number
  savedWindows: number
  status: string
  trainingSessionId: string
}

export function uploadAttentionBatch(
  trainingSessionId: number | string,
  request: AttentionBatchRequest,
) {
  return apiRequest<AttentionBatchResponse>(
    `/app/training-sessions/${encodeURIComponent(String(trainingSessionId))}/attention/batch`,
    {
      method: 'POST',
      body: request,
    },
  ).then((data) => {
    assertNumber(data.savedSamples, 'savedSamples')
    assertNumber(data.savedSummaries, 'savedSummaries')
    assertNumber(data.savedWindows, 'savedWindows')
    return data
  })
}

function assertNumber(value: unknown, fieldName: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`API response field must be a number: ${fieldName}`)
  }
}
