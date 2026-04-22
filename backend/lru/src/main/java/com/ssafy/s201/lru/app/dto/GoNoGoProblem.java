package com.ssafy.s201.lru.app.dto;

public record GoNoGoProblem(
        int order,
        GoNoGoStimulusType stimulusType,
        int assetId,
        int sdMs,
        int isiMs,
        int fixationMs
) {
}
