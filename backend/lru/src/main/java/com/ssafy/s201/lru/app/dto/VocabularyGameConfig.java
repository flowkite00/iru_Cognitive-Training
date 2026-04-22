package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record VocabularyGameConfig(
        int difficultyLevel,
        int problemCount,
        List<VocabularySource> sources
) {
}
