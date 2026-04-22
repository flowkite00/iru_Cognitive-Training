package com.ssafy.s201.lru.app.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameData;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameProblem;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class ShadowGameServiceTest {

    private final ShadowGameService shadowGameService = new ShadowGameService();

    @Test
    void generateCreatesProblemsWithDifficultyBasedChoiceCount() {
        ShadowGameConfig config = new ShadowGameConfig(
                List.of(1, 2, 3, 4, 5, 6),
                3,
                30,
                5,
                1000
        );

        ShadowGameData result = shadowGameService.generate(config);

        assertEquals(30, result.problemCount());
        assertEquals(5, result.choiceCount());
        assertEquals(1000, result.answerTimeMs());
        assertEquals(30, result.problems().size());

        for (ShadowGameProblem problem : result.problems()) {
            assertEquals(5, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }
}
