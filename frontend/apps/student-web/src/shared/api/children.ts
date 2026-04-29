import { apiRequest } from './client'

export type ChildCreationResponse = {
  age: number
  childId: number
  status: string
}

export function createChild(age: number) {
  return apiRequest<ChildCreationResponse>('/v1.0.0/children', {
    method: 'POST',
    body: { age },
  })
}
