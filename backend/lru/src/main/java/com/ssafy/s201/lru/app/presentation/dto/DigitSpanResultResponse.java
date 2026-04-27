package com.ssafy.s201.lru.app.presentation.dto;

public record DigitSpanResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
