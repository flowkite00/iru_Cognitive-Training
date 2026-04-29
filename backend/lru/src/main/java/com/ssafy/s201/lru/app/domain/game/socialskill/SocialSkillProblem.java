package com.ssafy.s201.lru.app.domain.game.socialskill;

import java.util.List;

public record SocialSkillProblem(
        String questionId,
        String contextImageUrl,
        String audioUrl,
        String situation,
        String question,
        List<SocialChoice> options
) {
}
