package com.ssafy.s201.lru.app.domain.game.shadow;

import java.util.List;

public record ShadowGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<ShadowGameProblem> problems
) {
}
