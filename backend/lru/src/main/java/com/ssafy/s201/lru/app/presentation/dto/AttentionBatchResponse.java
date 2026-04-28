package com.ssafy.s201.lru.app.presentation.dto;

public record AttentionBatchResponse(
        String status,
        String trainingSessionId,
        int savedWindows,
        int savedSummaries
) {
}
