package com.ssafy.s201.lru.app.domain.game.starpositionmemory;

public record StarInfo(
        int index,
        int assetId,
        boolean target,
        double displayTimeSeconds
) {
}
