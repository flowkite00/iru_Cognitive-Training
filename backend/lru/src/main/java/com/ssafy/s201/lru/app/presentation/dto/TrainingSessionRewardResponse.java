package com.ssafy.s201.lru.app.presentation.dto;

public record TrainingSessionRewardResponse(
        Long childId,
        Long trainingSessionId,
        Integer stampCountBefore,
        Integer stampCountAfter,
        Integer maxStampCount,
        Boolean earnedThisSession,
        Boolean alreadyRewarded,
        Boolean cycleCompleted
) {
}
