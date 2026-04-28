export type NBackTrial = {
  id: number
  value: string
  isMatch: boolean
}

export function createNBackTrials(values: string[], distance = 1): NBackTrial[] {
  return values.map((value, index) => ({
    id: index + 1,
    value,
    isMatch: index >= distance && value === values[index - distance],
  }))
}

export function calculateNBackScore(answers: boolean[], trials: NBackTrial[]) {
  const total = Math.min(answers.length, trials.length)

  if (total === 0) {
    return { correct: 0, total: 0, accuracy: 0 }
  }

  const correct = answers.slice(0, total).filter((answer, index) => answer === trials[index].isMatch).length

  return {
    correct,
    total,
    accuracy: correct / total,
  }
}
