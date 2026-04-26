package com.ssafy.s201.lru;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.application.GameDefinitionConfigMapper;
import com.ssafy.s201.lru.app.application.GameDefinitionService;
import com.ssafy.s201.lru.app.application.TrainingGameAssembler;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameService;
import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

@SpringBootTest
class ReasoningSpeechDatabaseIntegrationTest {

    @Autowired
    private GameDefinitionService gameDefinitionService;

    @Autowired
    private GameDefinitionConfigMapper gameDefinitionConfigMapper;

    @Autowired
    private ReasoningSpeechGameService reasoningSpeechGameService;

    @Test
    void generatesReasoningSpeechQuestionsWithStoryTextFromDatabase() {
        List<GameDefinition> activeGames = gameDefinitionService.getActiveSupportedGames();

        List<TrainingGameAssembler.GameConfigSpec<?>> specs = gameDefinitionConfigMapper.toSpecs(
                activeGames,
                Map.of(GameType.REASONING_SPEECH, 1),
                List.of(),
                List.of(),
                List.of()
        );

        ReasoningSpeechGameConfig config = specs.stream()
                .filter(spec -> spec.gameType() == GameType.REASONING_SPEECH)
                .map(spec -> (ReasoningSpeechGameConfig) spec.config())
                .findFirst()
                .orElseThrow(() -> new IllegalStateException("REASONING_SPEECH config was not created"));

        ReasoningSpeechGameData result = reasoningSpeechGameService.generate(config);

        assertEquals(config.sessionId(), result.sessionId());
        assertEquals(config.difficultyLevel(), result.difficultyLevel());
        assertEquals(config.problemCount(), result.problemCount());
        assertEquals(config.answerTimeMs(), result.answerTimeMs());
        assertEquals(config.problemCount(), result.questions().size());

        result.questions().forEach(question -> {
            assertNotNull(question.questionId());
            assertFalse(question.questionId().isBlank());
            assertNotNull(question.storyText());
            assertFalse(question.storyText().isBlank(), "storyText should come from problems.content_config.story_text");
            assertNotNull(question.question());
            assertFalse(question.question().isBlank());
            assertEquals(config.choiceCount(), question.options().size());
            assertEquals(1, question.options().stream().filter(option -> option.isAnswer()).count());
        });
    }
}
