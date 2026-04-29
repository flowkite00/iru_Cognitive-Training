import { useMemo } from 'react'

import { attentionAssets } from '../../../../assets'
import { GameShell } from '../../../../shared/ui'
import { useGoNoGoPlay } from '../model/useGoNoGoPlay'
import './GoNoGoPlay.css'

const TEXT = {
  area: '주의력',
  title: 'GO & NO GO',
  description:
    'GO가 나오면 빨간 풍선을 누르고, NO GO가 나오면 파란 풍선을 보고 기다려요.',
  start: '시작하기',
  fixationGuide: '가운데를 잘 보고 준비해요.',
  goGuide: '빨간 풍선이 나왔어요! 풍선을 눌러요.',
  noGoGuide: '파란 풍선이 나왔어요. 누르지 말고 기다려요.',
  correct: '참 잘했어요!',
  retry: '한 번 더 해봐요!',
  doneTitle: '끝났어요!',
  doneDescription: 'GO / NO GO 놀이를 모두 마쳤어요.',
  restart: '다시하기',
} as const

export function GoNoGoPlay() {
  const {
    currentTrial,
    feedbackText,
    feedbackTone,
    handleStimulusPress,
    isGoTrial,
    phase,
    remainingCount,
    startGame,
  } = useGoNoGoPlay()
  const balloonImage = isGoTrial ? attentionAssets.goNoGo.redBalloon : attentionAssets.goNoGo.blueBalloon
  const stimulusAlt = useMemo(() => currentTrial?.stimulusType ?? '', [currentTrial])

  return (
    <GameShell activeGameId="go-no-go" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.title}</h2>
          <p>{TEXT.description}</p>
          <div className="balloon-preview-row">
            <img alt="GO" src={attentionAssets.goNoGo.redBalloon} />
            <img alt="NO GO" src={attentionAssets.goNoGo.blueBalloon} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.start}
          </button>
        </div>
      ) : null}

      {phase === 'fixation' ? (
        <div className="attention-center">
          <strong className="fixation-mark">+</strong>
          <p>{TEXT.fixationGuide}</p>
        </div>
      ) : null}

      {phase === 'stimulus' && currentTrial ? (
        <div className="attention-center">
          <button className="balloon-button" onClick={handleStimulusPress} type="button">
            <img alt={stimulusAlt} src={balloonImage} />
          </button>
          <p>{isGoTrial ? TEXT.goGuide : TEXT.noGoGuide}</p>
        </div>
      ) : null}

      {phase === 'feedback' ? (
        <div className="attention-center">
          <div className={`feedback-badge ${feedbackTone === 'correct' ? 'correct' : 'wrong'}`}>
            {feedbackTone === 'correct' ? TEXT.correct : TEXT.retry}
          </div>
          <p>{feedbackText}</p>
        </div>
      ) : null}

      {phase === 'done' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.doneTitle}</h2>
          <p>{TEXT.doneDescription}</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.restart}
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}
