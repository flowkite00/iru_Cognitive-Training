package com.ssafy.s201.lru.app.domain.game.nback;

import java.util.List;

public record NBackGameConfig(
        Long sessionId,
        List<Integer> assetIds,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs,
        int clickRateMin,
        int clickRateMax,
        int backLevelMin,
        int backLevelMax
) {
}
