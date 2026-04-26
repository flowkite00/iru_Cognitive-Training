package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

public record RavenPuzzleOption(
        long optionId,
        int optionOrder,
        String imageUrl,
        boolean isAnswer
) {
}
