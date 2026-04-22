package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record TapOnSoundGameData(
        int difficultyLevel,
        int sessionLength,
        int minJitterMs,
        int maxJitterMs,
        List<Integer> jittersMs
) {
}
