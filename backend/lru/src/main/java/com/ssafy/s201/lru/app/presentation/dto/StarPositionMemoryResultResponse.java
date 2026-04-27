package com.ssafy.s201.lru.app.presentation.dto;

public record StarPositionMemoryResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
