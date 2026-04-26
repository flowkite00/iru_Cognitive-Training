package com.ssafy.s201.lru.app.domain.game.vocabulary;

import java.util.List;

public record VocabularyGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int totalSessionTime,
        int answerTimeMs,
        int sttTimeMs,
        List<VocabularyProblem> questions
) {
}
