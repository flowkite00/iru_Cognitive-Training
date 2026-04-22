package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record SocialSkillProblem(
        int order,
        Long scenarioId,
        String contextImageUrl,
        String audioUrl,
        String characterASpeech,
        List<SocialChoice> choices,
        int timeLimitSeconds
) {
}
