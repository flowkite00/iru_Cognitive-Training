package com.ssafy.s201.lru.app.presentation.dto;

import com.ssafy.s201.lru.app.domain.GameType;

public record AssignedTrainingGame(
        Long assignmentItemId,
        Long domainId,
        Long gameId,
        GameType gameType,
        Integer difficultyLevel
) {
}
