package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record GoNoGoGameConfig(
        int difficultyLevel,
        List<Integer> goAssetIds,
        List<Integer> noGoAssetIds
) {
}
