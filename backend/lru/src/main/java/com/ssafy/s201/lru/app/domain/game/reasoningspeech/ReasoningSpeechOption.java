package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

public record ReasoningSpeechOption(
        Long optionId,
        String optionText,
        int optionOrder,
        boolean isAnswer
) {
}
