package com.ssafy.s201.lru.app.presentation.dto;

public record TapOnSoundResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
