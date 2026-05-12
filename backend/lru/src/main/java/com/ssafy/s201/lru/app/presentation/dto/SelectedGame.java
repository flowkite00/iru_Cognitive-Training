package com.ssafy.s201.lru.app.presentation.dto;

import com.ssafy.s201.lru.app.domain.GameType;

public record SelectedGame(
        Long gameId,
        GameType gameType,
        Object payload,
        Long sessionGameId,
        Long domainId,
        Integer gameOrder
) {
    public SelectedGame(Long gameId, GameType gameType, Object payload) {
        this(gameId, gameType, payload, null, null, null);
    }
}
