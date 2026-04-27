package com.ssafy.s201.lru.app.domain.game.socialskill;

import java.util.List;

public record SocialSkillGameConfig(
        Long sessionId,
        Long gameId,
        int difficultyLevel,
        int problemCount,
        int timeLimitSeconds,
        List<SocialSkillSource> sources
) {
}
