package com.ssafy.s201.lru.app.presentation.dto;

public record RavenPuzzleResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
