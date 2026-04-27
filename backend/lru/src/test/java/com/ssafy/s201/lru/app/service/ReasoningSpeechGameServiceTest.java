package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameService;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechOption;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechQuestion;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReasoningSpeechGameServiceTest {

    private final ReasoningSpeechGameService reasoningSpeechGameService = new ReasoningSpeechGameService();

    @Test
    void generateCreatesSixProblemsWithFourChoices() {
        ReasoningSpeechGameConfig config = new ReasoningSpeechGameConfig(
                null,
                null,
                2,
                6,
                4,
                240000,
                List.of(
                        new ReasoningSpeechSource("question-1", "answer-1"),
                        new ReasoningSpeechSource("question-2", "answer-2"),
                        new ReasoningSpeechSource("question-3", "answer-3"),
                        new ReasoningSpeechSource("question-4", "answer-4"),
                        new ReasoningSpeechSource("question-5", "answer-5"),
                        new ReasoningSpeechSource("question-6", "answer-6"),
                        new ReasoningSpeechSource("question-7", "answer-7")
                )
        );

        ReasoningSpeechGameData result = reasoningSpeechGameService.generate(config);

        assertEquals(null, result.sessionId());
        assertEquals(2, result.difficultyLevel());
        assertEquals(6, result.problemCount());
        assertEquals(240000, result.answerTimeMs());
        assertEquals(6, result.questions().size());

        for (ReasoningSpeechQuestion question : result.questions()) {
            assertTrue(question.questionId() != null && !question.questionId().isBlank());
            assertEquals(4, question.options().size());
            assertEquals(1, question.options().stream().filter(ReasoningSpeechOption::isAnswer).count());
            for (int optionOrder = 0; optionOrder < question.options().size(); optionOrder++) {
                ReasoningSpeechOption option = question.options().get(optionOrder);
                assertEquals(optionOrder, option.optionOrder());
                assertTrue(option.optionText() != null && !option.optionText().isBlank());
            }
        }
    }
}
