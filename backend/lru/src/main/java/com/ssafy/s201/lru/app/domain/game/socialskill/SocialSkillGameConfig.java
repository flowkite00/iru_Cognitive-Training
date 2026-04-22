package com.ssafy.s201.lru.app.domain.game.socialskill;

import java.util.List;

public record SocialSkillGameConfig(
        int difficultyLevel,
        int problemCount,
        List<SocialSkillSource> sources
) {
}
