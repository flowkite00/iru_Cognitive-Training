package com.ssafy.s201.lru.app.domain.game.socialskill;

public record SocialChoice(
        Long optionId,
        String optionText,
        int optionOrder,
        SocialChoiceType type,
        boolean isAnswer
) {
    public SocialChoice(
            String optionText,
            SocialChoiceType type,
            boolean isAnswer
    ) {
        this(null, optionText, -1, type, isAnswer);
    }
}
