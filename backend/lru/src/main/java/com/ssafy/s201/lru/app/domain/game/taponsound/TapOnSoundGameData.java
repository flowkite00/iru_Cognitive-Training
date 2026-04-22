package com.ssafy.s201.lru.app.domain.game.taponsound;

import java.util.List;

public record TapOnSoundGameData(
        int difficultyLevel,
        int problemCount,
        int goRate,
        int responseTimeMs,
        int minJitterMs,
        int maxJitterMs,
        List<TapOnSoundProblem> problems
) {
}
