package com.ssafy.s201.lru.app.dto;

import java.util.List;

public record RavenMatrixGameData(
        int difficultyLevel,
        int problemCount,
        int choiceCount,
        int answerTimeMs,
        List<RavenMatrixGameProblem> problems
) {
}
