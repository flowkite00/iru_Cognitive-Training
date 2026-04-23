package com.ssafy.s201.lru.app.domain.game.taponsound;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameData;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundProblem;
import java.util.ArrayList;
import java.util.Collections;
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

        List<TapOnSoundProblem> problems = createProblems(config);

        return new TapOnSoundGameData(
                null,
                config.difficultyLevel(),
                config.problemCount(),
                config.goRate(),
                config.responseTimeMs(),
                config.jitterMinMs(),
                config.jitterMaxMs(),
                problems
        );
    }

    private void validate(TapOnSoundGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.goRate() < 0 || config.goRate() > 100) {
            throw new IllegalArgumentException("goRate must be between 0 and 100");
        }
        if (config.jitterMinMs() <= 0 || config.jitterMaxMs() < config.jitterMinMs()) {
            throw new IllegalArgumentException("jitter range is invalid");
        }
        if (config.responseTimeMs() <= 0) {
            throw new IllegalArgumentException("responseTimeMs must be positive");
        }
    }

    private List<TapOnSoundProblem> createProblems(TapOnSoundGameConfig config) {
        int goCount = Math.round(config.problemCount() * (config.goRate() / 100.0f));
        List<Boolean> goSignals = new ArrayList<>(config.problemCount());

        for (int i = 0; i < goCount; i++) {
            goSignals.add(true);
        }
        for (int i = goCount; i < config.problemCount(); i++) {
            goSignals.add(false);
        }
        Collections.shuffle(goSignals);

        List<TapOnSoundProblem> problems = new ArrayList<>(config.problemCount());
        for (int i = 0; i < config.problemCount(); i++) {
            problems.add(new TapOnSoundProblem(
                    i,
                    goSignals.get(i),
                    ThreadLocalRandom.current().nextInt(config.jitterMinMs(), config.jitterMaxMs() + 1)
            ));
        }
        return problems;
    }
}
