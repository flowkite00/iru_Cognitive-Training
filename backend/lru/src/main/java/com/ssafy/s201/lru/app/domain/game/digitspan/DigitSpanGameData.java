package com.ssafy.s201.lru.app.domain.game.digitspan;

import java.util.List;

public record DigitSpanGameData(
        int difficultyLevel,
        boolean reverseMode,
        int problemCount,
        int totalSessionTime,
        List<DigitSpanProblem> problems
) {
}
