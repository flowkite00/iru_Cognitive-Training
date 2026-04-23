package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechGameConfig(
        Long sessionId,
        Long gameId,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<ReasoningSpeechSource> sources
) {
}
