package com.ssafy.s201.lru.app.domain.game.digitspan;

import java.util.List;

public record DigitSpanProblem(
        int order,
        List<Integer> digitSequence,
        List<Integer> answerSequence,
        int timeLimitSeconds
) {
}
