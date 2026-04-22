package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleGameProblem(
        int order,
        int questionAssetId,
        int answerAssetId,
        List<Integer> choiceAssetIds
) {
}
