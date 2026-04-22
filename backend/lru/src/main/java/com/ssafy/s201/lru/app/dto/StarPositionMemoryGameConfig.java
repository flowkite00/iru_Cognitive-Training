package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record StarPositionMemoryGameConfig(
        int difficultyLevel,
        int problemCount,
        List<Integer> starAssetIds,
        List<Integer> distractorAssetIds
) {
}
