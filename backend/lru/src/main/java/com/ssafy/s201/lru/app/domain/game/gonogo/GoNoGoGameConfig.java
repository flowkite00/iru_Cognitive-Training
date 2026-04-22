package com.ssafy.s201.lru.app.domain.game.gonogo;

import java.util.List;

public record GoNoGoGameConfig(
        int difficultyLevel,
        List<Integer> goAssetIds,
        List<Integer> noGoAssetIds
) {
}
