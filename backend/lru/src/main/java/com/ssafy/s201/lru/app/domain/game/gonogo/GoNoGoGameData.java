package com.ssafy.s201.lru.app.domain.game.gonogo;

import java.util.List;

public record GoNoGoGameData(
        int difficultyLevel,
        int totalTrials,
        int goRatio,
        int sdMs,
        int isiMs,
        int fixationMs,
        List<GoNoGoProblem> problems
) {
}
