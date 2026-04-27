package com.ssafy.s201.lru.app.presentation.dto;

public record GoNogoResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
