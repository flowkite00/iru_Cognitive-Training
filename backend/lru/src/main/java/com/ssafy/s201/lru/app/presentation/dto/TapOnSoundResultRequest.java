package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record TapOnSoundResultRequest(
        String sessionId,
        List<TapOnSoundTrialResult> results
) {

    public record TapOnSoundTrialResult(
            Integer trialIndex,
            String simulusType,
            Boolean response,
            Integer trialIndeRx,
            Integer reactionTimeMs,
            Boolean isAnticipatory,
            String outcome
    ) {
    }
}
