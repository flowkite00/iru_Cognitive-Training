package com.ssafy.s201.lru.app.domain.game.gonogo;

import java.util.List;

public record GoNoGoGameConfig(
        int difficultyLevel,
        int totalTrials,
        int sdMs,
        int isiMs,
        List<Integer> goAssetIds,
        List<Integer> noGoAssetIds
) {
}
