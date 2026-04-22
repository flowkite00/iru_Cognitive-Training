package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleGameConfig(
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs
) {
}
