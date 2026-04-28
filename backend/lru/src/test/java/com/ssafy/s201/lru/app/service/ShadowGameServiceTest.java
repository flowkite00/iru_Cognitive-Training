package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameData;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameService;
import java.util.List;
import org.junit.jupiter.api.Test;

class ShadowGameServiceTest {

    private final ShadowGameService shadowGameService = new ShadowGameService(null, null, null);

    @Test
    void generateCreatesProblemsWithDifficultyBasedChoiceCount() {
        ShadowGameConfig config = new ShadowGameConfig(
                null,
                null,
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
        assertEquals(30, result.questions().size());

        assertTrue(result.questions().stream().allMatch(question -> question.options().size() == 5));
        assertTrue(result.questions().stream()
                .allMatch(question -> question.options().stream().anyMatch(option -> option.isAnswer())));
    }
}
