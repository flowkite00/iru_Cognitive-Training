package com.ssafy.s201.lru.v1_0_0.presentation.dto;

import com.ssafy.s201.lru.app.domain.GameType;
import java.util.List;

public record V1TrainingSessionResponse(
        String status,
        Long trainingSessionId,
        Long childId,
        Integer sessionNo,
        List<V1SelectedGame> games
) {

    public record V1SelectedGame(
            Long sessionGameId,
            Long domainId,
            Long gameId,
            GameType gameType,
            Integer gameOrder,
            List<V1GameLevelPayload> levels
    ) {
    }

    public record V1GameLevelPayload(
            Integer difficultyLevel,
            Integer problemCount,
            Object payload
    ) {
    }
}
