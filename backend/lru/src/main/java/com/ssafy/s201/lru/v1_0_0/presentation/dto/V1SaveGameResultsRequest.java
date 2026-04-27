package com.ssafy.s201.lru.v1_0_0.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;

public record V1SaveGameResultsRequest(
        Long gameId,
        List<V1ProblemResult> results
) {

    public record V1ProblemResult(
            Integer orderNo,
            Long problemId,
            String resultType,
            Boolean isCorrect,
            LocalDateTime startedAt,
            LocalDateTime submittedAt,
            Integer durationMs,
            Integer answerChangeCount,
            String presentedPayload,
            String selectedAnswer,
            Object resultPayload
    ) {
    }
}
