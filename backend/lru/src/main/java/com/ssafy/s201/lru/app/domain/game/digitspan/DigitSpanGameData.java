package com.ssafy.s201.lru.app.domain.game.digitspan;

import java.util.List;

public record DigitSpanGameData(
        Long sessionId,
        int difficultyLevel,
        int totalSessionTime,
        int forwardProblemCount,
        int backwardProblemCount,
        int forwardSpan,
        int backwardSpan,
        int forwardResponseTimeMs,
        int backwardResponseTimeMs,
        List<DigitSpanProblem> questions
) {
}
