package com.ssafy.s201.lru.app.domain.game.gonogo;

import java.util.List;

public record GoNoGoGameConfig(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int goRate,
        int sdMs,
        int isiMs,
        List<Integer> goAssetIds,
        List<Integer> noGoAssetIds
) {
}
