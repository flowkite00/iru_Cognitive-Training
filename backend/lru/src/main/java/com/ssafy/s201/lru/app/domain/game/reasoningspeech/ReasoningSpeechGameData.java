package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechGameData(
        Long sessionId,
        int level,
        int totalQuestions,
        int answerTimeMs,
        List<ReasoningSpeechQuestion> questions
) {
}
