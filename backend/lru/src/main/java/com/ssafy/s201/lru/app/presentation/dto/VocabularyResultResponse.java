package com.ssafy.s201.lru.app.presentation.dto;

public record VocabularyResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
