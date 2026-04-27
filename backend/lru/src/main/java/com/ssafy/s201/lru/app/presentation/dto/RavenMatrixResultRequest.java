package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record RavenMatrixResultRequest(
        String sessionId,
        List<RavenMatrixTrialResult> results
) {

    public record RavenMatrixTrialResult(
            String questionId,
            Integer selectedOptionId,
            Boolean isCorrect,
            Integer responseTimeMs
    ) {
    }
}
