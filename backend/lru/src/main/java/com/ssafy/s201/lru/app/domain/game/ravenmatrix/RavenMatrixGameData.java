package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import java.util.List;

public record RavenMatrixGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<RavenMatrixQuestion> questions
) {
}
