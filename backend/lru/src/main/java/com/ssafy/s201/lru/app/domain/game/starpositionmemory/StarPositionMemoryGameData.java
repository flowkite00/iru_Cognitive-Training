package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

import java.util.List;

public record StarPositionMemoryGameData(
        int difficultyLevel,
        int problemCount,
        int totalSessionTime,
        List<StarPositionMemoryProblem> problems
) {
}
