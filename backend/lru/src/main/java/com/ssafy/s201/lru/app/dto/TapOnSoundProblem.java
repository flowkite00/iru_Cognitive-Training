package com.ssafy.s201.lru.app.dto;

public record TapOnSoundProblem(
        int order,
        boolean go,
        int jitterMs
) {
}
