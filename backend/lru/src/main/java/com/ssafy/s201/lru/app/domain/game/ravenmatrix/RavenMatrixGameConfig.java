package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import java.util.List;

public record RavenMatrixGameConfig(
        Long sessionId,
        Long gameId,
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs
) {
    public RavenMatrixGameConfig(
            Long sessionId,
            List<Integer> assetIds,
            int difficultyLevel,
            int problemCount,
            int answerTimeMs
    ) {
        this(sessionId, null, assetIds, difficultyLevel, problemCount, answerTimeMs);
    }
}
