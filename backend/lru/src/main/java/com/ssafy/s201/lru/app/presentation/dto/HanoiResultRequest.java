package com.ssafy.s201.lru.app.presentation.dto;

public record HanoiResultRequest(
        String sessionId,
        Integer totalMoves,
        Integer initialRtMs,
        Integer invalidMoveCount,
        Integer elapsedTimeMs,
        Boolean isSuccess
) {
}
