package com.ssafy.s201.lru.app.presentation.dto;

public record SocialSkillResultResponse(
        String status,
        String sessionId,
        int receivedCount
) {
}
