package com.ssafy.s201.lru.app.domain.game.socialskill;

import java.util.List;

public record SocialSkillGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int totalSessionTime,
        List<SocialSkillProblem> problems
) {
}
