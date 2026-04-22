package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record StarPositionMemoryProblem(
        int order,
        List<StarInfo> sequence,
        List<Integer> answerSequence,
        int timeLimitSeconds,
        int activeStarCount
) {
}
