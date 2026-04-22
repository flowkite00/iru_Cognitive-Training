package com.ssafy.s201.lru.app.domain.game.nback;

import java.util.List;

public record NBackGameData(
        int difficultyLevel,
        int problemCount,
        int answerTimeMs,
        int clickRate,
        int targetCount,
        List<NBackProblem> problems
) {
}
