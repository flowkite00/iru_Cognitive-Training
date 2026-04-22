package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<ReasoningSpeechProblem> problems
) {
}
