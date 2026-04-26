package com.ssafy.s201.lru.app.domain.game.digitspan;

public record DigitSpanGameConfig(
        Long sessionId,
        int difficultyLevel,
        int forwardProblemCount,
        int backwardProblemCount,
        int forwardSpan,
        int backwardSpan,
        int forwardResponseTimeMs,
        int backwardResponseTimeMs
) {
}
