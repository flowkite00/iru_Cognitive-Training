package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record DigitSpanGameData(
        int difficultyLevel,
        boolean reverseMode,
        int problemCount,
        int totalSessionTime,
        List<DigitSpanProblem> problems
) {
}
