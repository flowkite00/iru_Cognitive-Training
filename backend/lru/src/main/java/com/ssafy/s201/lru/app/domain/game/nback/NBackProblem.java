package com.ssafy.s201.lru.app.domain.game.nback;

public record NBackProblem(
        int order,
        int assetId,
        int backLevel,
        boolean target
) {
}
