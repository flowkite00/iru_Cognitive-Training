import { useRouter } from '@tanstack/react-router'

import { mapAssets } from '../../assets'

export function CompletePage() {
  const router = useRouter()

  const restart = () => {
    sessionStorage.clear()
    router.navigate({ to: '/' })
  }

  return (
    <section className="screen complete-screen">
      <img alt="" className="complete-image" src={mapAssets.learningCenter} />
      <h1>참 잘했어요!</h1>
      <p>오늘의 학습 게임을 모두 마쳤어요.</p>
      <button className="dark-start-button" onClick={restart} type="button">
        처음으로
      </button>
    </section>
  )
}
