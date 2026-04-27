package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record ReasoningSpeechResultRequest(
        String sessionId,
        List<ReasoningSpeechTrialResult> results
) {

    public record ReasoningSpeechTrialResult(
            String questionId,
            Integer selectedIndex,
            Boolean isCorrect,
            Integer responseTimeMs
    ) {
    }
}
