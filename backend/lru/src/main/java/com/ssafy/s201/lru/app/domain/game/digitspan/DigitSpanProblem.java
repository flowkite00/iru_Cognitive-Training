package com.ssafy.s201.lru.app.domain.game.digitspan;

import java.util.List;

public record DigitSpanProblem(
        int order,
        String mode,
        List<Integer> digitSequence,
        List<Integer> answerSequence,
        String audioUrl
) {
    public DigitSpanProblem(
            int order,
            String mode,
            List<Integer> digitSequence,
            List<Integer> answerSequence
    ) {
        this(order, mode, digitSequence, answerSequence, "");
    }
}
