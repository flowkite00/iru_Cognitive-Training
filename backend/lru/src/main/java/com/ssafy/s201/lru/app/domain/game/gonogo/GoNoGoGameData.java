package com.ssafy.s201.lru.app.domain.game.gonogo;

import java.util.List;

public record GoNoGoGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int goRate,
        int sdMs,
        int isiMs,
        int fixationMs,
        List<GoNoGoProblem> questions
) {
}
