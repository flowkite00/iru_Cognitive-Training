package com.ssafy.s201.lru.app.domain.game.vocabulary;

import java.util.List;

public record VocabularyGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int totalSessionTime,
        List<VocabularyProblem> problems
) {
}
