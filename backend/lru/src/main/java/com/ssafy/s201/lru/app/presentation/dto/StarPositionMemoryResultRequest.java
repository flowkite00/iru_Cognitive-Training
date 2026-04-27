package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record StarPositionMemoryResultRequest(
        String sessionId,
        List<StarPositionMemoryTrialResult> results
) {

    public record StarPositionMemoryTrialResult(
            Integer trialIndex,
            List<SelectedStep> selectedSequence,
            Boolean isCorrect,
            Integer correctSteps,
            Integer reactionTimeMs
    ) {
    }

    public record SelectedStep(
            Integer stepIndex,
            Integer positionId
    ) {
    }
}
