package com.ssafy.s201.lru.app.domain.game.digitspan;

public record DigitSpanGameConfig(
        int difficultyLevel,
        boolean reverseMode,
        int problemCount,
        int sequenceLength,
        int responseTimeMs
) {
}
