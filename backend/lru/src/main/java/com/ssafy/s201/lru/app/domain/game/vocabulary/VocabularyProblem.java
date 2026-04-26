package com.ssafy.s201.lru.app.domain.game.vocabulary;

import java.util.List;

public record VocabularyProblem(
        String questionId,
        String question,
        String contextSentence,
        String targetWord,
        List<VocabularyOption> options
) {
}
