package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import java.util.List;

public record RavenMatrixGameConfig(
        Long sessionId,
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs
) {
}
