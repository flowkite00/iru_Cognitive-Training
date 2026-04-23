package com.ssafy.s201.lru.app.domain.game.hanoi;

import java.util.List;

public record HanoiGameConfig(
        List<Integer> assetIds,
        int difficultyLevel,
        boolean reverseMode,
        int diskCount,
        int minMoves,
        int timeLimitMs
) {
}
