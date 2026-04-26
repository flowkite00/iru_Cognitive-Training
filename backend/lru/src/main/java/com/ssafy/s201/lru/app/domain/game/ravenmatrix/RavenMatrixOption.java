package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

public record RavenMatrixOption(
        long optionId,
        int optionOrder,
        String imageUrl,
        boolean isAnswer
) {
}
