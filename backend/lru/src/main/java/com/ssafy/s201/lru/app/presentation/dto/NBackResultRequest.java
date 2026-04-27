package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record NBackResultRequest(
        String sessionId,
        List<NBackTrialResult> results
) {

    public record NBackTrialResult(
            Integer trialIndex,
            Boolean response,
            Boolean isCorrect,
            Integer reactionTimeMs,
            String outcome
    ) {
    }
}
