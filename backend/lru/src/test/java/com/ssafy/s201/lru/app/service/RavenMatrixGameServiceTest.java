package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameData;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixOption;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixQuestion;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class RavenMatrixGameServiceTest {

    private final RavenMatrixGameService ravenMatrixGameService = new RavenMatrixGameService(null, null, null);

    @Test
    void generateCreatesTenProblemsWithFourChoices() {
        RavenMatrixGameConfig config = new RavenMatrixGameConfig(
                null,
                List.of(1, 2, 3, 4, 5, 6),
                1,
                10,
                15000
        );

        RavenMatrixGameData result = ravenMatrixGameService.generate(config);

        assertEquals(null, result.sessionId());
        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(15000, result.answerTimeMs());
        assertEquals(10, result.questions().size());

        for (RavenMatrixQuestion problem : result.questions()) {
            assertEquals(4, problem.options().size());
            assertEquals(1, problem.options().stream().filter(RavenMatrixOption::isAnswer).count());
            assertTrue(problem.options().stream().allMatch(option -> option.optionId() > 0));
        }
    }
}
