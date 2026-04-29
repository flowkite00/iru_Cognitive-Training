import { useMemo } from 'react'

import { problemSolvingAssets } from '../../../assets'
import { GameShell } from '../../../shared/ui'
import type { BackendImageChoiceProblem } from '../../session-flow/model/imageChoicePayload'
import { readBackendImageChoiceProblems } from '../../session-flow/model/imageChoicePayload'
import { getBackendTrainingGameLevels } from '../../session-flow/model/store'
import { useBackendImageChoiceGame } from '../../session-flow/model/useBackendImageChoiceGame'
import './PuzzleMatchGame.css'

export function PuzzleMatchGame() {
  const problems = useMemo(() => readPuzzleProblems(), [])
  const {
    boardImage,
    currentProblem,
    handleOptionSelect,
    introOptionImages,
    isSessionComplete,
    phase,
    remainingQuestionCount,
    selectedChoiceId,
    startGame,
  } = useBackendImageChoiceGame({
    areaId: 'problem-solving',
    problems,
  })

  return (
    <GameShell
      activeGameId="puzzle-match"
      areaId="problem-solving"
      isAreaComplete={isSessionComplete}
      remainingCount={remainingQuestionCount}
      title="퍼즐 맞추기"
    >
      {phase === 'intro' ? (
        <div className="problem-intro">
          <span>문제해결</span>
          <h2>퍼즐 맞추기</h2>
          <p>빈칸에 들어갈 퍼즐 조각을 골라주세요.</p>
          <div className="pattern-preview">
            <img alt="" src={boardImage} />
            <div>
              {introOptionImages.map((option) => (
                <img alt="" key={option} src={option} />
              ))}
            </div>
          </div>
          <button className="dark-start-button" onClick={startGame} type="button">
            시작하기
          </button>
        </div>
      ) : null}

      {phase === 'play' && currentProblem ? (
        <div className="pattern-play-panel">
          <h2>알맞은 퍼즐 조각을 선택해 주세요.</h2>
          <div className="pattern-board-frame">
            <img alt="" src={currentProblem.boardImage} />
          </div>
          <div className="pattern-options">
            {currentProblem.options.map((option) => (
              <button
                className={selectedChoiceId === option.choiceId ? 'selected' : ''}
                key={option.choiceId}
                onClick={() => handleOptionSelect(option)}
                type="button"
              >
                <span>{option.optionIndex}</span>
                <img alt="" src={option.image} />
              </button>
            ))}
          </div>
        </div>
      ) : null}
    </GameShell>
  )
}

function readPuzzleProblems(): BackendImageChoiceProblem[] {
  try {
    return readBackendImageChoiceProblems(
      getBackendTrainingGameLevels('problem-solving'),
      'RAVEN_PUZZLE',
    )
  } catch (error) {
    console.warn('[student-web] falling back to local RAVEN_PUZZLE questions', error)
  }

  return [
    {
      answerTimeMs: 10000,
      boardImage: problemSolvingAssets.puzzle.board,
      difficultyLevel: 1,
      options: problemSolvingAssets.puzzle.options.map((image, index) => ({
        choiceId: index + 1,
        image,
        isAnswer: image === problemSolvingAssets.puzzle.answer,
        optionIndex: index + 1,
      })),
      questionId: 'local-puzzle-1',
    },
  ]
}
