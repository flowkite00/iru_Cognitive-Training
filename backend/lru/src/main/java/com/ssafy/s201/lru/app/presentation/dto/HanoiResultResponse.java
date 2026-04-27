package com.ssafy.s201.lru.app.presentation.dto;

public record HanoiResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
