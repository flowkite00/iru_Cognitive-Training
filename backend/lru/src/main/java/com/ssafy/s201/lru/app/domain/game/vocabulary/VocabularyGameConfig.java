package com.ssafy.s201.lru.app.domain.game.vocabulary;

import java.util.List;

public record VocabularyGameConfig(
        int difficultyLevel,
        int problemCount,
        List<VocabularySource> sources
) {
}
