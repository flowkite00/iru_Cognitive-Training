import { attentionAssets } from '../../../../assets'
import { GameShell } from '../../../../shared/ui'
import { useSoundTapPlay } from '../model/useSoundTapPlay'
import './SoundTapPlay.css'

const TEXT = {
  area: '주의력',
  title: '소리 반응 놀이',
  description:
    '목표 소리가 나오면 빨리 누르고, 멈춤 소리가 나오면 누르지 말고 기다려요.',
  start: '시작하기',
  waiting: '소리를 기다려요',
  target: '목표',
  nonTarget: '멈춤',
  tapNow: '지금 탭!',
  hold: '기다려요',
  doneTitle: '끝났어요!',
  doneDescription: '소리 반응 놀이를 모두 마쳤어요.',
  restart: '다시하기',
  correctCount: '정답 문제',
  meanRt: '평균 반응',
  omission: '놓친 소리',
  early: '빠른 터치',
  falseAlarm: '잘못 터치',
} as const

export function SoundTapPlay() {
  const {
    currentTrial,
    handleTap,
    isGoSignal,
    phase,
    remainingCount,
    responseTimeMs,
    startGame,
    summary,
    targetPosition,
  } = useSoundTapPlay()
  const showTarget = phase === 'signal'
  const showWaitingDot = phase === 'waiting' || phase === 'transition'
  const signalImage = isGoSignal ? attentionAssets.soundTap.target : attentionAssets.soundTap.nonTarget

  return (
    <GameShell activeGameId="sound-tap" areaId="attention" isAreaComplete={phase === 'done'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.title}</h2>
          <p>{TEXT.description}</p>
          <div className="sound-demo-row">
            <img alt={TEXT.target} className="sound-demo-image" src={attentionAssets.soundTap.target} />
            <img alt={TEXT.nonTarget} className="sound-demo-image" src={attentionAssets.soundTap.nonTarget} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.start}
          </button>
        </div>
      ) : null}

      {phase === 'waiting' || phase === 'signal' || phase === 'transition' ? (
        <button className="sound-play-field" onClick={handleTap} type="button">
          <span className="sound-guide">{phase === 'signal' ? (isGoSignal ? TEXT.tapNow : TEXT.hold) : TEXT.waiting}</span>
          {showWaitingDot ? <span className="ready-dot" /> : null}
          {showTarget && currentTrial ? (
            <img alt="" className="signal-image" src={signalImage} style={targetPosition} />
          ) : null}
          <span className="response-guide">응답 시간 {responseTimeMs}ms</span>
        </button>
      ) : null}

      {phase === 'done' ? (
        <div className="attention-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.doneTitle}</h2>
          <p>{TEXT.doneDescription}</p>
          <div className="summary-grid">
            <SummaryItem label={TEXT.correctCount} value={`${summary.correctCount}`} />
            <SummaryItem label={TEXT.meanRt} value={summary.meanReactionTimeMs ? `${summary.meanReactionTimeMs}ms` : '-'} />
            <SummaryItem label={TEXT.omission} value={`${summary.omissionCount}`} />
            <SummaryItem label={TEXT.early} value={`${summary.prematureCount}`} />
            <SummaryItem label={TEXT.falseAlarm} value={`${summary.falseAlarmCount}`} />
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.restart}
          </button>
        </div>
      ) : null}
    </GameShell>
  )
}

function SummaryItem({ label, value }: { label: string; value: string }) {
  return (
    <div className="summary-item">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
