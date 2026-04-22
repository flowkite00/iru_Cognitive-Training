package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record ReasoningSpeechGameConfig(
        int difficultyLevel,
        int problemCount,
        int answerTimeMs,
        List<ReasoningSpeechSource> sources
) {
}
