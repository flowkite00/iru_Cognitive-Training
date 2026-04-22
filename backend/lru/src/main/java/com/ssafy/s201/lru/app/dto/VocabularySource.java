package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record VocabularySource(
        Long wordId,
        String contextSentence,
        String targetWord,
        String answerChoice,
        List<String> distractorChoices
) {
}
