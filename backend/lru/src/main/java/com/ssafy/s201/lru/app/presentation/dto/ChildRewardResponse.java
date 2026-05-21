package com.ssafy.s201.lru.app.presentation.dto;

public record ChildRewardResponse(
        String status,
        Long childId,
        Integer stampCount,
        Integer maxStampCount,
        Boolean cycleCompleted,
        Long lastRewardedTrainingSessionId
) {
}
