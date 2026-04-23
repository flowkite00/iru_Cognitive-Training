package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

public record RavenMatrixOption(
        long choiceId,
        int optionIndex,
        String imageUrl,
        boolean isAnswer
) {
}
