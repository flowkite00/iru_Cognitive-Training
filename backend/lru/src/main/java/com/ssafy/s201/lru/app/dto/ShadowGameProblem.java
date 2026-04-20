package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record ShadowGameProblem(
        int order,
        int questionAssetId,
        int answerAssetId,
        List<Integer> choiceAssetIds
) {
}
