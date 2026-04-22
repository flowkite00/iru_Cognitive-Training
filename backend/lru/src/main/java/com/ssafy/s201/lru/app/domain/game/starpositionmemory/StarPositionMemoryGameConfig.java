package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import java.util.List;

public record StarPositionMemoryGameConfig(
        int difficultyLevel,
        int problemCount,
        List<Integer> starAssetIds,
        List<Integer> distractorAssetIds
) {
}
