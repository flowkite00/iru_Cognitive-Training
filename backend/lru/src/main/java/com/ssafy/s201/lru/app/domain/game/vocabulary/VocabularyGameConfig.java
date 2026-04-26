package com.ssafy.s201.lru.app.domain.game.vocabulary;

import java.util.List;

public record VocabularyGameConfig(
        Long sessionId,
        Long gameId,
        int difficultyLevel,
        int problemCount,
        int solvingTimeLimitSeconds,
        int sttTimeLimitSeconds,
        List<VocabularySource> sources
) {
}
