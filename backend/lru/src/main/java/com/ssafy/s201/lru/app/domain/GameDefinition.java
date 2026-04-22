package com.ssafy.s201.lru.app.domain;

import com.fasterxml.jackson.databind.JsonNode;

public record GameDefinition(
        Long gameId,
        GameType gameType,
        int sortOrder,
        JsonNode problemCount,
        JsonNode gameConfig
) {
}
