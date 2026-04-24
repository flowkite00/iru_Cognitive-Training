package com.ssafy.s201.lru;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;

import com.ssafy.s201.lru.app.application.GameDefinitionConfigMapper;
import com.ssafy.s201.lru.app.application.GameDefinitionService;
import com.ssafy.s201.lru.app.application.TrainingGameAssembler;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameData;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ShadowDatabaseIntegrationTest {

    @Autowired
    private GameDefinitionService gameDefinitionService;

    @Autowired
    private GameDefinitionConfigMapper gameDefinitionConfigMapper;

    @Autowired
    private ShadowGameService shadowGameService;

    @Test
    void generatesShadowQuestionsFromDatabase() {
        List<GameDefinition> activeGames = gameDefinitionService.getActiveSupportedGames();

        List<TrainingGameAssembler.GameConfigSpec<?>> specs = gameDefinitionConfigMapper.toSpecs(
                activeGames,
                Map.of(GameType.SHADOW, 3),
                List.of(),
                List.of(),
                List.of()
        );

        ShadowGameConfig config = specs.stream()
                .filter(spec -> spec.gameType() == GameType.SHADOW)
                .map(spec -> (ShadowGameConfig) spec.config())
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("SHADOW config was not created"));

        ShadowGameData result = shadowGameService.generate(config);

        assertEquals(config.sessionId(), result.sessionId());
        assertEquals(config.difficultyLevel(), result.difficultyLevel());
        assertEquals(config.choiceCount(), result.choiceCount());
        assertEquals(config.problemCount(), result.problemCount());
        assertEquals(config.answerTimeMs(), result.answerTimeMs());
        assertEquals(config.problemCount(), result.questions().size());

        result.questions().forEach(question -> {
            assertNotNull(question.questionId());
            assertNotNull(question.questionImageUrl());
            assertFalse(question.questionImageUrl().isBlank());
            assertEquals(config.choiceCount(), question.options().size());
            assertEquals(1, question.options().stream().filter(option -> option.isAnswer()).count());
            question.options().forEach(option -> {
                assertNotNull(option.optionId());
                assertNotNull(option.optionImageUrl());
                assertFalse(option.optionImageUrl().isBlank());
            });
        });
    }
}
