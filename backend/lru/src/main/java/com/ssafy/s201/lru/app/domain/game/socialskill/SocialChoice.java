package com.ssafy.s201.lru.app.domain.game.socialskill;

public record SocialChoice(
        String content,
        SocialChoiceType type,
        boolean answer
) {
}
