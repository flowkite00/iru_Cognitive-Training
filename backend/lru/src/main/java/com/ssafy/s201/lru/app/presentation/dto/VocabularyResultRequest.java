package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record VocabularyResultRequest(
        String sessionId,
        List<VocabularyTrialResult> results
) {

    public record VocabularyTrialResult(
            String questionId,
            Integer selectedOptionOrder,
            Boolean isCorrect,
            Integer responseTimeMs,
            String sttText,
            Integer sttDurationMs
    ) {
    }
}
