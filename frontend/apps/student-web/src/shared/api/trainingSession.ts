import { apiRequest } from './client'

export type StartTrainingSessionRequest = {
  childId: number
}

export type TrainingSession = {
  id: number
  childId: number
  startedAt: string
}

export function startTrainingSession(request: StartTrainingSessionRequest) {
  return apiRequest<TrainingSession>('/api/v1/training-sessions', {
    method: 'POST',
    body: request,
  })
}
