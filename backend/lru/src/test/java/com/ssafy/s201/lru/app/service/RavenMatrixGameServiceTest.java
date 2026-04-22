package com.ssafy.s201.lru.app.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameData;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameProblem;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class RavenMatrixGameServiceTest {

    private final RavenMatrixGameService ravenMatrixGameService = new RavenMatrixGameService();

    @Test
    void generateCreatesTenProblemsWithFourChoices() {
        RavenMatrixGameConfig config = new RavenMatrixGameConfig(
                List.of(1, 2, 3, 4, 5, 6),
                1,
                10,
                15000
        );

        RavenMatrixGameData result = ravenMatrixGameService.generate(config);

        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(15000, result.answerTimeMs());
        assertEquals(10, result.problems().size());

        for (RavenMatrixGameProblem problem : result.problems()) {
            assertEquals(4, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }
}
