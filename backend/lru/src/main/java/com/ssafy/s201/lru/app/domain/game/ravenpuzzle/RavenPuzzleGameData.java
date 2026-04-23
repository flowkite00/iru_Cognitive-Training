package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleGameData(
        Long sessionId,
        int difficultyLevel,
        int totalQuestions,
        int choiceCount,
        int answerTimeMs,
        List<RavenPuzzleQuestion> questions
) {
}
