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
  }).then((data) => {
    assertNumber(data.childId, 'childId')
    assertNumber(data.age, 'age')
    return data
  })
}

function assertNumber(value: unknown, fieldName: string) {
  if (typeof value !== 'number' || Number.isNaN(value)) {
    throw new Error(`API response field must be a number: ${fieldName}`)
  }
}
