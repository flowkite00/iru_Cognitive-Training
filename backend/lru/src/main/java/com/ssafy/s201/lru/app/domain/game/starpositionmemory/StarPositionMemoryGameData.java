package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import java.util.List;

public record StarPositionMemoryGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int totalSessionTime,
        int itemCount,
        boolean hasDistractor,
        int displayTimeMs,
        int responseTimeMs,
        List<StarPositionMemoryProblem> questions
) {
}
