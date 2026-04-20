package com.ssafy.s201.lru.app.dto;

public record SelectedGame(
        Long gameId,
        GameType gameType,
        Object payload
) {
}
