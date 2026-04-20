package com.ssafy.s201.lru.app.service;

import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameData;
import java.util.ArrayList;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class TapOnSoundGameService implements GamePayloadGenerator<TapOnSoundGameConfig> {

    @Override
    public GameType supports() {
        return GameType.TAP_ON_SOUND;
    }

    @Override
    public TapOnSoundGameData generate(TapOnSoundGameConfig config) {
        validate(config);

        Range sessionLengthRange = resolveSessionLengthRange(config.difficultyLevel());
        Range jitterRange = resolveJitterRange(config.difficultyLevel());

        int sessionLength = pickRandomValue(sessionLengthRange);
        List<Integer> jittersMs = createJitters(sessionLength, jitterRange);

        return new TapOnSoundGameData(
                config.difficultyLevel(),
                sessionLength,
                jitterRange.min(),
                jitterRange.max(),
                jittersMs
        );
    }

    private void validate(TapOnSoundGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
    }

    private Range resolveSessionLengthRange(int difficultyLevel) {
        return switch (difficultyLevel) {
            case 1 -> new Range(30, 30);
            case 2 -> new Range(35, 40);
            case 3 -> new Range(40, 50);
            case 4 -> new Range(50, 60);
            case 5 -> new Range(60, 60);
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + difficultyLevel);
        };
    }

    private Range resolveJitterRange(int difficultyLevel) {
        return switch (difficultyLevel) {
            case 1 -> new Range(1500, 4000);
            case 2 -> new Range(1200, 4000);
            case 3 -> new Range(1000, 4000);
            case 4, 5 -> new Range(1000, 4500);
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + difficultyLevel);
        };
    }

    private int pickRandomValue(Range range) {
        return ThreadLocalRandom.current().nextInt(range.min(), range.max() + 1);
    }

    private List<Integer> createJitters(int sessionLength, Range jitterRange) {
        List<Integer> jitters = new ArrayList<>(sessionLength);
        for (int i = 0; i < sessionLength; i++) {
            jitters.add(pickRandomValue(jitterRange));
        }
        return jitters;
    }

    private record Range(
            int min,
            int max
    ) {
    }
}
