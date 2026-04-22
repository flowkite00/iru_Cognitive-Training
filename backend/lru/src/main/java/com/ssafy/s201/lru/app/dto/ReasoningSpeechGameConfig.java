package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record ReasoningSpeechGameConfig(
        int difficultyLevel,
        List<ReasoningSpeechSource> sources
) {
}
