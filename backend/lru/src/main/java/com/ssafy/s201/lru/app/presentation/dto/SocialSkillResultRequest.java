package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record SocialSkillResultRequest(
        String sessionId,
        List<SocialSkillTrialResult> results
) {

    public record SocialSkillTrialResult(
            String questionId,
            Integer selectedOptionOrder,
            String selectedType,
            Boolean isCorrect,
            Integer responseTimeMs
    ) {
    }
}
