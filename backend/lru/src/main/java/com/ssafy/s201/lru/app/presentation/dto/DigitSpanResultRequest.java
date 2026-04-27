package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record DigitSpanResultRequest(
        String sessionId,
        List<DigitSpanTrialResult> results
) {

    public record DigitSpanTrialResult(
            Integer trialIndex,
            String mode,
            List<SelectedNumber> selectedSequence,
            Boolean isCorrect,
            Integer correctSteps,
            Integer reactionTimeMs
    ) {
    }

    public record SelectedNumber(
            Integer stepIndex,
            Integer number
    ) {
    }
}
