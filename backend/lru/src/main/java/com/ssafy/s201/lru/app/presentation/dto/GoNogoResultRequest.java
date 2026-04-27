package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record GoNogoResultRequest(
        String sessionId,
        List<GoNogoTrialResult> results
) {

    public record GoNogoTrialResult(
            Integer trialIndex,
            String stimulusType,
            Boolean response,
            Boolean isCorrect,
            Integer reactionTimeMs,
            Boolean isAnticipatory,
            Integer timeFromSessionStartMs,
            String outcome
    ) {
    }
}
