package com.ssafy.s201.lru.app.domain.game.nback;

public record NBackProblem(
        int backLevel,
        int assetId,
        int assetIndex,
        boolean isTarget,
        boolean scored
) {
}
