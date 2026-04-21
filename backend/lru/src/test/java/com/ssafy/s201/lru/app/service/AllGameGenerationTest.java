package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.dto.NBackGameConfig;
import com.ssafy.s201.lru.app.dto.NBackGameData;
import com.ssafy.s201.lru.app.dto.NBackProblem;
import com.ssafy.s201.lru.app.dto.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.dto.RavenMatrixGameData;
import com.ssafy.s201.lru.app.dto.RavenMatrixGameProblem;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameData;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameProblem;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechProblem;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.dto.ShadowGameConfig;
import com.ssafy.s201.lru.app.dto.ShadowGameData;
import com.ssafy.s201.lru.app.dto.ShadowGameProblem;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameData;
import com.ssafy.s201.lru.app.dto.TapOnSoundProblem;
import java.util.List;
import org.junit.jupiter.api.Test;

class AllGameGenerationTest {

    private final NBackGameService nBackGameService = new NBackGameService();
    private final ShadowGameService shadowGameService = new ShadowGameService();
    private final RavenMatrixGameService ravenMatrixGameService = new RavenMatrixGameService();
    private final RavenPuzzleGameService ravenPuzzleGameService = new RavenPuzzleGameService();
    private final TapOnSoundGameService tapOnSoundGameService = new TapOnSoundGameService();
    private final ReasoningSpeechGameService reasoningSpeechGameService = new ReasoningSpeechGameService();

    @Test
    void generatesNBackGame() {
        NBackGameData result = nBackGameService.generate(
                new NBackGameConfig(List.of(1, 2, 3, 4), 3, 20, 950)
        );

        assertEquals(3, result.difficultyLevel());
        assertEquals(20, result.problemCount());
        assertEquals(950, result.answerTimeMs());
        assertEquals(20, result.problems().size());
        assertTrue(result.clickRate() >= 45 && result.clickRate() <= 65);
        assertTrue(result.targetCount() >= 0 && result.targetCount() <= result.problemCount());

        for (NBackProblem problem : result.problems()) {
            assertTrue(problem.assetId() >= 1 && problem.assetId() <= 4);
            assertTrue(problem.backLevel() == 1 || problem.backLevel() == 2);
        }
    }

    @Test
    void generatesShadowGame() {
        ShadowGameData result = shadowGameService.generate(
                new ShadowGameConfig(List.of(1, 2, 3, 4, 5, 6), 4, 30, 6, 900)
        );

        assertEquals(4, result.difficultyLevel());
        assertEquals(30, result.problemCount());
        assertEquals(6, result.choiceCount());
        assertEquals(900, result.answerTimeMs());
        assertEquals(30, result.problems().size());

        for (ShadowGameProblem problem : result.problems()) {
            assertEquals(6, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }

    @Test
    void generatesRavenMatrixGame() {
        RavenMatrixGameData result = ravenMatrixGameService.generate(
                new RavenMatrixGameConfig(List.of(10, 11, 12, 13, 14, 15), 1, 10, 15000)
        );

        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(15000, result.answerTimeMs());
        assertEquals(10, result.problems().size());

        for (RavenMatrixGameProblem problem : result.problems()) {
            assertEquals(4, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }

    @Test
    void generatesRavenPuzzleGame() {
        RavenPuzzleGameData result = ravenPuzzleGameService.generate(
                new RavenPuzzleGameConfig(List.of(20, 21, 22, 23, 24, 25), 2, 10, 30000)
        );

        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(30000, result.answerTimeMs());
        assertEquals(10, result.problems().size());

        for (RavenPuzzleGameProblem problem : result.problems()) {
            assertEquals(4, problem.choiceAssetIds().size());
            assertTrue(problem.choiceAssetIds().contains(problem.answerAssetId()));
        }
    }

    @Test
    void generatesTapOnSoundGame() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(
                new TapOnSoundGameConfig(5, 60, 75, 1000, 4500, 600)
        );

        assertEquals(5, result.difficultyLevel());
        assertEquals(60, result.problemCount());
        assertEquals(75, result.goRate());
        assertEquals(600, result.responseTimeMs());
        assertEquals(1000, result.minJitterMs());
        assertEquals(4500, result.maxJitterMs());
        assertEquals(60, result.problems().size());
        assertTrue(result.problems().stream().allMatch(problem -> problem.jitterMs() >= 1000 && problem.jitterMs() <= 4500));
    }

    @Test
    void generatesReasoningSpeechGame() {
        ReasoningSpeechGameData result = reasoningSpeechGameService.generate(
                new ReasoningSpeechGameConfig(
                        3,
                        6,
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
                )
        );

        assertEquals(3, result.difficultyLevel());
        assertEquals(6, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(240000, result.answerTimeMs());
        assertEquals(6, result.problems().size());

        for (ReasoningSpeechProblem problem : result.problems()) {
            assertEquals(4, problem.choiceSentences().size());
            assertTrue(problem.choiceSentences().contains(problem.answerSentence()));
            assertTrue(problem.questionSentence().startsWith("question-"));
        }
    }
}
