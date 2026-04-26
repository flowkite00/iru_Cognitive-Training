package com.ssafy.s201.lru.app.domain.game.socialskill;

import java.util.List;

public record SocialSkillGameData(
        Long sessionId,
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int totalSessionTime,
        int answerTimeMs,
        List<SocialSkillProblem> questions
) {
}
