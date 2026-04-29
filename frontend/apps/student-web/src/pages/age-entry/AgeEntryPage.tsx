import { useState } from 'react'

import { router } from '../../router'
import { createChild } from '../../shared/api/children'
import { Decorations, Mascot } from '../../shared/ui'

const AGE_PLACEHOLDER = '나이를 입력해 주세요'

export function AgeEntryPage() {
  const [age, setAge] = useState('')
  const [error, setError] = useState('')
  const [isFocused, setIsFocused] = useState(false)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const canSubmit = age.length > 0 && !isSubmitting

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    const parsedAge = Number(age)

    if (!Number.isInteger(parsedAge) || parsedAge < 1 || parsedAge > 18) {
      setError('1세부터 18세까지 입력할 수 있어요.')
      return
    }

    try {
      setIsSubmitting(true)
      const child = await createChild(parsedAge)

      sessionStorage.setItem('studentAge', String(child.age))
      sessionStorage.setItem('childId', String(child.childId))
      sessionStorage.setItem('childSessionStatus', child.status)
      router.navigate({ to: '/session' })
    } catch (createChildError) {
      console.error(createChildError)
      setError('학생 정보를 저장하지 못했어요. 백엔드 실행 상태를 확인해 주세요.')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <section className="screen age-screen">
      <Decorations />
      <div className="screen-heading">
        <h1>학생 나이 입력</h1>
        <p>훈련을 시작하기 전에 학생의 나이를 입력해 주세요.</p>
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
          {isSubmitting ? '저장 중...' : '시작하기'}
        </button>
      </form>
    </section>
  )
}
