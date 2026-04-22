package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechProblem(
        int order,
        String questionSentence,
        String answerSentence,
        List<String> choiceSentences
) {
}
