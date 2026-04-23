package com.ssafy.s201.lru.app.domain.game.shadow;

public record ShadowOption(
        Long optionId,
        String optionImageUrl,
        int optionOrder,
        boolean isAnswer
) {
}
