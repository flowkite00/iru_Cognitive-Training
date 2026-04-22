package com.ssafy.s201.lru.app.dto;

public record TapOnSoundGameConfig(
        int difficultyLevel,
        int problemCount,
        int goRate,
        int jitterMinMs,
        int jitterMaxMs,
        int responseTimeMs
) {
}
