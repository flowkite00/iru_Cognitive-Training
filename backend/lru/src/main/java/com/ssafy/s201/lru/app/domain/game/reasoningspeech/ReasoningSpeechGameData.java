package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int answerTimeMs,
        List<ReasoningSpeechQuestion> questions
) {
}
