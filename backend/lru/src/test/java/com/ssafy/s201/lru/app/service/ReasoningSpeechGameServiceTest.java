package com.ssafy.s201.lru.app.application;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameService;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechProblem;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import java.util.List;
import org.junit.jupiter.api.Test;

class ReasoningSpeechGameServiceTest {

    private final ReasoningSpeechGameService reasoningSpeechGameService = new ReasoningSpeechGameService();

    @Test
    void generateCreatesSixProblemsWithFourChoices() {
        ReasoningSpeechGameConfig config = new ReasoningSpeechGameConfig(
                2,
                6,
                240000,
                List.of(
                        new ReasoningSpeechSource("문제1", "정답1"),
                        new ReasoningSpeechSource("문제2", "정답2"),
                        new ReasoningSpeechSource("문제3", "정답3"),
                        new ReasoningSpeechSource("문제4", "정답4"),
                        new ReasoningSpeechSource("문제5", "정답5"),
                        new ReasoningSpeechSource("문제6", "정답6"),
                        new ReasoningSpeechSource("문제7", "정답7")
                )
        );

        ReasoningSpeechGameData result = reasoningSpeechGameService.generate(config);

        assertEquals(2, result.difficultyLevel());
        assertEquals(6, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(240000, result.answerTimeMs());
        assertEquals(6, result.problems().size());

        for (ReasoningSpeechProblem problem : result.problems()) {
            assertEquals(4, problem.choiceSentences().size());
            assertTrue(problem.choiceSentences().contains(problem.answerSentence()));
        }
    }
}
