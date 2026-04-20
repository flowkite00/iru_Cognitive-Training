package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.dto.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameData;
import org.junit.jupiter.api.Test;

class TapOnSoundGameServiceTest {

    private final TapOnSoundGameService tapOnSoundGameService = new TapOnSoundGameService();

    @Test
    void generateCreatesFixedLengthSessionForLevelOne() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(new TapOnSoundGameConfig(1));

        assertEquals(1, result.difficultyLevel());
        assertEquals(30, result.sessionLength());
        assertEquals(1500, result.minJitterMs());
        assertEquals(4000, result.maxJitterMs());
        assertEquals(30, result.jittersMs().size());
        assertTrue(result.jittersMs().stream().allMatch(jitter -> jitter >= 1500 && jitter <= 4000));
    }

    @Test
    void generateCreatesRandomizedLengthSessionForLevelFour() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(new TapOnSoundGameConfig(4));

        assertEquals(4, result.difficultyLevel());
        assertTrue(result.sessionLength() >= 50 && result.sessionLength() <= 60);
        assertEquals(1000, result.minJitterMs());
        assertEquals(4500, result.maxJitterMs());
        assertEquals(result.sessionLength(), result.jittersMs().size());
        assertTrue(result.jittersMs().stream().allMatch(jitter -> jitter >= 1000 && jitter <= 4500));
    }
}
