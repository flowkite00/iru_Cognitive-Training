package com.ssafy.s201.lru.app.presentation.dto;

public record ShadowResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
