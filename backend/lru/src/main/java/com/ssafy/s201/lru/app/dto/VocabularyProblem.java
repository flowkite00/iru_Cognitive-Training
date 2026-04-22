package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record VocabularyProblem(
        int order,
        Long wordId,
        String contextSentence,
        String targetWord,
        String answerChoice,
        List<String> choices,
        int solvingTimeLimit,
        int sttTimeLimit
) {
}
