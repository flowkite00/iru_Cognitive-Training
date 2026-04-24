package com.ssafy.s201.lru.app.domain.game.shadow;

import java.util.List;

public record ShadowGameData(
        Long sessionId,
        int difficultyLevel,
        int choiceCount,
        int problemCount,
        int answerTimeMs,
        List<ShadowQuestion> questions
) {
}
