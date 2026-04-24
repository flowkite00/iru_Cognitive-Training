package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

public record RavenPuzzleOption(
        long choiceId,
        int optionIndex,
        String imageUrl,
        boolean isAnswer
) {
}
