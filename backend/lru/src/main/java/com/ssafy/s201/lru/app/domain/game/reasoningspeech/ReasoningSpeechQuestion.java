package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechQuestion(
        String questionId,
        String storyText,
        String question,
        List<ReasoningSpeechOption> options
) {
}
