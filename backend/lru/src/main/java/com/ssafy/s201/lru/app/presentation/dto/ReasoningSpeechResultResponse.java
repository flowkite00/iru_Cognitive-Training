package com.ssafy.s201.lru.app.presentation.dto;

public record ReasoningSpeechResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
