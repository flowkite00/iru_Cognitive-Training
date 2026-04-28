package com.ssafy.s201.lru.v1_0_0.presentation.dto;

public record V1SaveGameResultsResponse(
        String status,
        Long trainingSessionId,
        Long sessionGameId,
        Long gameId,
        Integer receivedCount
) {
}
