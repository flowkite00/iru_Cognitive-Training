package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<RavenPuzzleGameProblem> problems
) {
}
