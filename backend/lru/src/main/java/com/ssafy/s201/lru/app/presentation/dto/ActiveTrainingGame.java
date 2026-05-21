package com.ssafy.s201.lru.app.presentation.dto;

import com.ssafy.s201.lru.app.domain.GameType;

public record ActiveTrainingGame(
        Long gameId,
        GameType gameType,
        Object payload,
        Long sessionGameId,
        Long domainId,
        Integer gameOrder,
        String sessionGameStatus
) {
}
