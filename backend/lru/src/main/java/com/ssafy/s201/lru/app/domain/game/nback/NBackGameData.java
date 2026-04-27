package com.ssafy.s201.lru.app.domain.game.nback;

import java.util.List;

public record NBackGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int checkPer,
        int answerTimeMs,
        List<String> assetList,
        List<NBackProblem> questions
) {
}
