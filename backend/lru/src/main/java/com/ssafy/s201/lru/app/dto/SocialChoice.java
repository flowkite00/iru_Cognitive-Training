package com.ssafy.s201.lru.app.dto;

public record SocialChoice(
        String content,
        SocialChoiceType type,
        boolean answer
) {
}
