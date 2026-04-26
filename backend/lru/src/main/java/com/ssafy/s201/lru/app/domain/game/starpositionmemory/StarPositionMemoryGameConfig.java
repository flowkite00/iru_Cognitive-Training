package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import java.util.List;

public record StarPositionMemoryGameConfig(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int itemCount,
        boolean hasDistractor,
        int displayTimeMs,
        int responseTimeMs,
        List<Integer> starAssetIds,
        List<Integer> distractorAssetIds
) {
}
