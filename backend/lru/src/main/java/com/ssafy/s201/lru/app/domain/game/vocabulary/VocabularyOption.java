package com.ssafy.s201.lru.app.domain.game.vocabulary;

public record VocabularyOption(
        Long optionId,
        String optionText,
        int optionOrder,
        boolean isAnswer
) {
    public VocabularyOption(
            String optionText,
            int optionOrder,
            boolean isAnswer
    ) {
        this(null, optionText, optionOrder, isAnswer);
    }
}
