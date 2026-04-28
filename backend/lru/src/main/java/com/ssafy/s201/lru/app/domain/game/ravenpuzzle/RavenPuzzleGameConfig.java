package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleGameConfig(
        Long sessionId,
        Long gameId,
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs
) {
    public RavenPuzzleGameConfig(
            Long sessionId,
            List<Integer> assetIds,
            int difficultyLevel,
            int problemCount,
            int answerTimeMs
    ) {
        this(sessionId, null, assetIds, difficultyLevel, problemCount, answerTimeMs);
    }
}
