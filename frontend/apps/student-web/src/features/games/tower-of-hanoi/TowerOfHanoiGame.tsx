import { useMemo, useState } from 'react'

import { problemSolvingAssets } from '../../../assets'
import type { GameProblemResult } from '../../../shared/api/trainingSession'
import { GameShell } from '../../../shared/ui'
import {
  requireArray,
  requireBoolean,
  requireDifficultyLevel,
  requireNumber,
  requirePositiveNumber,
  requireRecord,
  requireString,
} from '../../session-flow/model/backendPayload'
import {
  getBackendTrainingGamePayload,
  saveAssignedTrainingGameResults,
} from '../../session-flow/model/store'
import './TowerOfHanoiGame.css'

type PoleId = 'a' | 'b' | 'c'
type Phase = 'intro' | 'playing' | 'cleared'
type Disk = {
  color: string
  id: string
  size: number
}
type PuzzleState = {
  poles: Record<PoleId, Disk[]>
  sourcePole: PoleId
  targetPole: PoleId
}
type HanoiConfig = {
  difficultyLevel: 1 | 2 | 3
  diskCount: number
  disks: Disk[]
  minMoves: number
  mode: 'forward' | 'reverse'
  startPeg: PoleId
  targetPeg: PoleId
  timeLimitMs: number
}

const POLE_IDS: PoleId[] = ['a', 'b', 'c']
const DISK_COLORS = ['#f28c7c', '#f4c36a', '#7db7a5', '#7f95d1']
const TEXT = {
  area: '\uBB38\uC81C\uD574\uACB0',
  title: '\uD558\uB178\uC774\uD0D1',
  description:
    '\uC791\uC740 \uC6D0\uBC18\uB9CC \uD070 \uC6D0\uBC18 \uC704\uC5D0 \uC62C\uB824\uB193\uC744 \uC218 \uC788\uC5B4\uC694. \uC2DC\uC791 \uAE30\uB465\uC758 \uC6D0\uBC18\uC744 \uBAA9\uD45C \uAE30\uB465\uC73C\uB85C \uBAA8\uB450 \uC62E\uACA8\uBCF4\uC138\uC694.',
  start: '\uC2DC\uC791\uD558\uAE30',
  move: '\uC774\uB3D9',
  minMoves: '\uCD5C\uC18C',
  source: '\uC2DC\uC791',
  target: '\uBAA9\uD45C',
  warning: '\uD070 \uC6D0\uBC18\uC740 \uC791\uC740 \uC6D0\uBC18 \uC704\uC5D0 \uC62C\uB824\uB193\uC744 \uC218 \uC5C6\uC5B4\uC694.',
  clearedTitle: '\uC88B\uC544\uC694!',
  clearedBody: '\uC774 \uC601\uC5ED\uC758 \uAC8C\uC784\uC744 \uB9C8\uCCE4\uC5B4\uC694.',
  restart: '\uB2E4\uC2DC\uD558\uAE30',
} as const

export function TowerOfHanoiGame() {
  const config = useMemo(() => readHanoiConfig(), [])
  const [phase, setPhase] = useState<Phase>('intro')
  const [puzzle, setPuzzle] = useState<PuzzleState>(() => createPuzzle(config))
  const [moveCount, setMoveCount] = useState(0)
  const [invalidMoveCount, setInvalidMoveCount] = useState(0)
  const [selectedPole, setSelectedPole] = useState<PoleId | null>(null)
  const [warningMessage, setWarningMessage] = useState<string | null>(null)
  const [startedAt, setStartedAt] = useState<number | null>(null)

  const remainingCount = phase === 'cleared' ? 0 : 1

  const startGame = () => {
    setPuzzle(createPuzzle(config))
    setMoveCount(0)
    setInvalidMoveCount(0)
    setSelectedPole(null)
    setWarningMessage(null)
    setStartedAt(Date.now())
    saveAssignedTrainingGameResults('problem-solving', [])
    setPhase('playing')
  }

  const moveDisk = (sourcePole: PoleId, targetPole: PoleId) => {
    if (sourcePole === targetPole) return

    const fromStack = puzzle.poles[sourcePole]
    const toStack = puzzle.poles[targetPole]
    const movingDisk = fromStack[fromStack.length - 1]
    const targetTop = toStack[toStack.length - 1]

    if (!movingDisk) return

    if (!isValidMove(config.mode, movingDisk, targetTop)) {
      setInvalidMoveCount((current) => current + 1)
      setWarningMessage(TEXT.warning)
      return
    }

    const nextPoles: Record<PoleId, Disk[]> = {
      a: [...puzzle.poles.a],
      b: [...puzzle.poles.b],
      c: [...puzzle.poles.c],
    }

    nextPoles[sourcePole].pop()
    nextPoles[targetPole].push(movingDisk)

    setPuzzle({ ...puzzle, poles: nextPoles })
    setMoveCount((current) => current + 1)
    setWarningMessage(null)

    if (nextPoles[config.targetPeg].length === config.diskCount) {
      saveAssignedTrainingGameResults('problem-solving', [
        toHanoiProblemResult({
          config,
          durationMs: Date.now() - (startedAt ?? Date.now()),
          invalidMoveCount,
          moveCount: moveCount + 1,
        }),
      ])
      setPhase('cleared')
    }
  }

  const handlePolePress = (poleId: PoleId) => {
    if (phase !== 'playing') return

    if (!selectedPole) {
      if (puzzle.poles[poleId].length > 0) {
        setSelectedPole(poleId)
        setWarningMessage(null)
      }
      return
    }

    moveDisk(selectedPole, poleId)
    setSelectedPole(null)
  }

  const poleTopDiskIds = useMemo(
    () =>
      POLE_IDS.reduce<Record<PoleId, string | undefined>>(
        (result, poleId) => ({
          ...result,
          [poleId]: puzzle.poles[poleId].at(-1)?.id,
        }),
        { a: undefined, b: undefined, c: undefined },
      ),
    [puzzle.poles],
  )

  return (
    <GameShell activeGameId="tower-of-hanoi" areaId="problem-solving" isAreaComplete={phase === 'cleared'} remainingCount={remainingCount} title={TEXT.title}>
      {phase === 'intro' ? (
        <div className="hanoi-intro">
          <span>{TEXT.area}</span>
          <h2>{TEXT.title}</h2>
          <p>{TEXT.description}</p>
          <button className="dark-start-button" onClick={startGame} type="button">
            {TEXT.start}
          </button>
        </div>
      ) : null}

      {phase === 'playing' || phase === 'cleared' ? (
        <div className="hanoi-shell">
          <div className="hanoi-board">
            <div className="hanoi-top-row">
              <div className="hanoi-info">
                <span>{TEXT.move} {moveCount}</span>
                <span>{TEXT.minMoves} {config.minMoves}</span>
              </div>
            </div>

            {warningMessage ? <div className="hanoi-warning">{warningMessage}</div> : null}

            <div className="hanoi-board-visual">
              <img alt="" className="hanoi-board-bg" src={problemSolvingAssets.hanoi.board} />

              {POLE_IDS.map((poleId) => {
                const isSource = poleId === puzzle.sourcePole
                const isTarget = poleId === puzzle.targetPole

                return isSource || isTarget ? (
                  <div className={`hanoi-pole-label hanoi-pole-${poleId}`} key={`${poleId}-label`}>
                    {isSource ? TEXT.source : TEXT.target}
                  </div>
                ) : null
              })}

              {POLE_IDS.map((poleId) => (
                <button
                  aria-label={`pole ${poleId}`}
                  className={`hanoi-pole-lane hanoi-pole-${poleId} ${selectedPole === poleId ? 'is-selected' : ''}`}
                  key={poleId}
                  onClick={() => handlePolePress(poleId)}
                  type="button"
                >
                  <span className="hanoi-disk-stack">
                    {puzzle.poles[poleId].map((disk, index) => (
                      <span
                        className={`hanoi-disk hanoi-disk-${disk.size} ${poleTopDiskIds[poleId] === disk.id ? 'is-top' : ''}`}
                        key={disk.id}
                        style={{
                          backgroundColor: disk.color,
                          bottom: `${index * 27}px`,
                        }}
                      >
                        <span className="hanoi-disk-shade" />
                        <span className="hanoi-disk-gloss" />
                        <span className="hanoi-disk-hole" />
                      </span>
                    ))}
                  </span>
                </button>
              ))}
            </div>

            {phase === 'cleared' ? (
              <div className="hanoi-cleared">
                <h3>{TEXT.clearedTitle}</h3>
                <p>{TEXT.clearedBody}</p>
                <button className="dark-start-button" onClick={startGame} type="button">
                  {TEXT.restart}
                </button>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </GameShell>
  )
}

function createPuzzle(config: HanoiConfig): PuzzleState {
  const disks = config.disks.length > 0 ? config.disks : Array.from({ length: config.diskCount }, (_, index) => ({
    id: `forward-${index + 1}`,
    size: index + 1,
    color: DISK_COLORS[index],
  }))
  const orderedDisks =
    config.mode === 'forward'
      ? [...disks].sort((a, b) => b.size - a.size)
      : [...disks].sort((a, b) => a.size - b.size)

  return {
    sourcePole: config.startPeg,
    targetPole: config.targetPeg,
    poles: {
      a: config.startPeg === 'a' ? orderedDisks : [],
      b: config.startPeg === 'b' ? orderedDisks : [],
      c: config.startPeg === 'c' ? orderedDisks : [],
    },
  }
}

function readHanoiConfig(): HanoiConfig {
  try {
    const payload = getBackendTrainingGamePayload('problem-solving')
    const data = requireRecord(payload, 'HANOI.payload')
    const context = 'HANOI.payload'
    const disks = requireArray(data.disks, `${context}.disks`).map((disk, index) =>
      toHanoiDisk(disk, `${context}.disks[${index}]`),
    )
    const diskCount = requirePositiveNumber(data, 'diskCount', context)

    if (disks.length < diskCount) {
      throw new Error(`${context}.disks: expected at least ${diskCount} disks.`)
    }

    return {
      difficultyLevel: requireDifficultyLevel(data.difficultyLevel, [1, 2, 3] as const, 'HANOI.payload.difficultyLevel'),
      diskCount,
      disks: disks.slice(0, diskCount),
      minMoves: requirePositiveNumber(data, 'minMoves', context),
      mode: requireBoolean(data, 'reverseMode', context) ? 'reverse' : 'forward',
      startPeg: readPeg(requireNumber(data, 'startPeg', context), `${context}.startPeg`),
      targetPeg: readPeg(requireNumber(data, 'targetPeg', context), `${context}.targetPeg`),
      timeLimitMs: requirePositiveNumber(data, 'timeLimitMs', context),
    }
  } catch (error) {
    console.warn('[student-web] falling back to local HANOI config', error)
  }

  const disks = Array.from({ length: 2 }, (_, index) => ({
    id: `local-${index + 1}`,
    size: index + 1,
    color: DISK_COLORS[index],
  }))

  return {
    difficultyLevel: 1,
    diskCount: 2,
    disks,
    minMoves: 3,
    mode: 'forward',
    startPeg: Math.random() > 0.5 ? 'a' : 'b',
    targetPeg: 'c',
    timeLimitMs: 60000,
  }
}

function toHanoiDisk(disk: unknown, context: string): Disk {
  const backendDisk = requireRecord(disk, context)

  return {
    color: requireString(backendDisk, 'colorCode', context),
    id: String(requireNumber(backendDisk, 'diskId', context)),
    size: requireNumber(backendDisk, 'sizeOrder', context),
  }
}

function readPeg(value: number, context: string): PoleId {
  if (value === 0) return 'a'
  if (value === 1) return 'b'
  if (value === 2) return 'c'

  throw new Error(`${context}: expected 0, 1, or 2.`)
}

function isValidMove(mode: HanoiConfig['mode'], movingDisk: Disk, targetTop?: Disk) {
  if (!targetTop) return true

  return mode === 'forward' ? movingDisk.size < targetTop.size : movingDisk.size > targetTop.size
}

function toHanoiProblemResult({
  config,
  durationMs,
  invalidMoveCount,
  moveCount,
}: {
  config: HanoiConfig
  durationMs: number
  invalidMoveCount: number
  moveCount: number
}): GameProblemResult {
  return {
    answerChangeCount: invalidMoveCount,
    durationMs,
    isCorrect: true,
    orderNo: 1,
    presentedPayload: JSON.stringify(config),
    problemId: null,
    resultPayload: {
      difficultyLevel: config.difficultyLevel,
      diskCount: config.diskCount,
      invalidMoveCount,
      isSuccess: true,
      minMoves: config.minMoves,
      moveCount,
      reverseMode: config.mode === 'reverse',
      startPeg: config.startPeg,
      targetPeg: config.targetPeg,
      timeLimitMs: config.timeLimitMs,
    },
    resultType: 'SUMMARY',
    selectedAnswer: 'CLEARED',
  }
}
