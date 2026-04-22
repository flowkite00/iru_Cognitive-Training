package com.ssafy.s201.lru.app.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameData;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameProblem;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class RavenPuzzleGameServiceTest {

    private final RavenPuzzleGameService ravenPuzzleGameService = new RavenPuzzleGameService();

    @Test
    void generateCreatesTenProblemsWithFourChoices() {
        RavenPuzzleGameConfig config = new RavenPuzzleGameConfig(
                List.of(11, 12, 13, 14, 15, 16),
                2,
                10,
                30000
        );

        RavenPuzzleGameData result = ravenPuzzleGameService.generate(config);

        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(30000, result.answerTimeMs());
        assertEquals(10, result.problems().size());

        for (RavenPuzzleGameProblem problem : result.problems()) {
            assertEquals(4, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }
}
