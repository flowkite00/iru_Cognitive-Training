package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameData;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleOption;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleQuestion;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class RavenPuzzleGameServiceTest {

    private final RavenPuzzleGameService ravenPuzzleGameService = new RavenPuzzleGameService(null, null, null);

    @Test
    void generateCreatesTenProblemsWithFourChoices() {
        RavenPuzzleGameConfig config = new RavenPuzzleGameConfig(
                null,
                List.of(11, 12, 13, 14, 15, 16),
                2,
                10,
                30000
        );

        RavenPuzzleGameData result = ravenPuzzleGameService.generate(config);

        assertEquals(null, result.sessionId());
        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(30000, result.answerTimeMs());
        assertEquals(10, result.questions().size());

        for (RavenPuzzleQuestion problem : result.questions()) {
            assertEquals(4, problem.options().size());
            assertEquals(1, problem.options().stream().filter(RavenPuzzleOption::isAnswer).count());
            assertTrue(problem.options().stream().allMatch(option -> option.optionId() > 0));
        }
    }
}
