package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import java.util.List;

public record StarPositionMemoryProblem(
        int order,
        List<StarInfo> sequence,
        List<Integer> answerSequence,
        int timeLimitSeconds,
        int activeStarCount
) {
}
