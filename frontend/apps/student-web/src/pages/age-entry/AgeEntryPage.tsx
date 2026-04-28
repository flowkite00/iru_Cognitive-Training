import { useState } from 'react'

import { router } from '../../router'
import { Decorations, Mascot } from '../../shared/ui'

const AGE_PLACEHOLDER = '나이를 입력해주세요'

export function AgeEntryPage() {
  const [age, setAge] = useState('')
  const [error, setError] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const canSubmit = age.length > 0

  const submit = (event: React.FormEvent) => {
    event.preventDefault()
    const parsedAge = Number(age)

    if (!Number.isInteger(parsedAge) || parsedAge < 5 || parsedAge > 15) {
      setError('5세부터 15세까지 입력할 수 있어요.')
      return
    }

    sessionStorage.setItem('studentAge', String(parsedAge))
    router.navigate({ to: '/session' })
  }

  return (
    <section className="screen age-screen">
      <Decorations />
      <div className="screen-heading">
        <h1>나이 입력</h1>
        <p>학습을 시작할 나이를 입력해주세요</p>
      </div>
      <form className="age-form" onSubmit={submit}>
        <Mascot />
        <label className={`age-field ${error ? 'is-error' : ''}`}>
          <span>나이</span>
          <input
            inputMode="numeric"
            maxLength={2}
            onBlur={() => setIsFocused(false)}
            onChange={(event) => {
              setAge(event.target.value.replace(/\D/g, '').slice(0, 2))
              setError('')
            }}
            onFocus={() => setIsFocused(true)}
            placeholder={isFocused ? '' : AGE_PLACEHOLDER}
            value={age}
          />
          <small>{error || ' '}</small>
        </label>
        <button className="primary-button" disabled={!canSubmit} type="submit">
          시작하기
        </button>
      </form>
    </section>
  )
}
