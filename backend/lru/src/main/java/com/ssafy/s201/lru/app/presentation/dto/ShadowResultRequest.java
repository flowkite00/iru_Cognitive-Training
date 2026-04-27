package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record ShadowResultRequest(
        String sessionId,
        List<ShadowTrialResult> results
) {

    public record ShadowTrialResult(
            Integer questionId,
            Integer selectedOptionId,
            Boolean isCorrect,
            Integer reactionTimeMs,
            Boolean isTimeout
    ) {
    }
}
