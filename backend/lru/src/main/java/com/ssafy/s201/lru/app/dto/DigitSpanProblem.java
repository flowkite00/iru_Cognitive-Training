package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record DigitSpanProblem(
        int order,
        List<Integer> digitSequence,
        List<Integer> answerSequence,
        int timeLimitSeconds
) {
}
