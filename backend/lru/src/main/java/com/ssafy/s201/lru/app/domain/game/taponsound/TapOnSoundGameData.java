package com.ssafy.s201.lru.app.domain.game.taponsound;

import java.util.List;

public record TapOnSoundGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int goRate,
        int responseTimeMs,
        int minJitterMs,
        int maxJitterMs,
        List<TapOnSoundProblem> questions
) {
}
