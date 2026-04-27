package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameData;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundProblem;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameService;
import org.junit.jupiter.api.Test;

class TapOnSoundGameServiceTest {

    private final TapOnSoundGameService tapOnSoundGameService = new TapOnSoundGameService();

    @Test
    void generateCreatesGoOnlySessionForLevelOne() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(
                new TapOnSoundGameConfig(1, 30, 100, 1500, 4000, 1200)
        );

        assertEquals(null, result.sessionId());
        assertEquals(1, result.difficultyLevel());
        assertEquals(30, result.problemCount());
        assertEquals(100, result.goRate());
        assertEquals(1200, result.responseTimeMs());
        assertEquals(1500, result.minJitterMs());
        assertEquals(4000, result.maxJitterMs());
        assertEquals(30, result.questions().size());
        assertTrue(result.questions().stream().allMatch(TapOnSoundProblem::go));
        assertTrue(result.questions().stream().allMatch(problem -> problem.jitterMs() >= 1500 && problem.jitterMs() <= 4000));
    }

    @Test
    void generateCreatesMixedGoSessionForLevelFour() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(
                new TapOnSoundGameConfig(4, 60, 80, 1000, 4500, 700)
        );

        assertEquals(null, result.sessionId());
        assertEquals(4, result.difficultyLevel());
        assertEquals(60, result.problemCount());
        assertEquals(80, result.goRate());
        assertEquals(700, result.responseTimeMs());
        assertEquals(1000, result.minJitterMs());
        assertEquals(4500, result.maxJitterMs());
        assertEquals(60, result.questions().size());
        assertTrue(result.questions().stream().allMatch(problem -> problem.jitterMs() >= 1000 && problem.jitterMs() <= 4500));
        long goCount = result.questions().stream().filter(TapOnSoundProblem::go).count();
        assertEquals(48, goCount);
    }
}
