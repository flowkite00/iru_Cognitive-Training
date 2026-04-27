package com.ssafy.s201.lru.app.presentation.dto;

public record RavenMatrixResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
