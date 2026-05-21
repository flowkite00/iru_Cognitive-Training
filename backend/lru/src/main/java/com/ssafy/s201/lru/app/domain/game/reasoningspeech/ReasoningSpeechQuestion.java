package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import java.util.List;

public record ReasoningSpeechQuestion(
        String questionId,
        String contextImageUrl,
        String audioUrl,
        String storyText,
        String question,
        List<ReasoningSpeechOption> options
) {
}
