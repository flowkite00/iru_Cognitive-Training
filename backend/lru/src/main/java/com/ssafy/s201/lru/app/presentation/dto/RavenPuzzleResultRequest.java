package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record RavenPuzzleResultRequest(
        String sessionId,
        List<PuzzleMatchTrialResult> results
) {

    public record PuzzleMatchTrialResult(
            String questionId,
            Integer selectedOptionId,
            Boolean isCorrect,
            Integer responseTimeMs
    ) {
    }
}
