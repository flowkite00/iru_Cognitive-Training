package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record HanoiGameConfig(
        List<Integer> assetIds,
        int difficultyLevel,
        boolean reverseMode
) {
}
