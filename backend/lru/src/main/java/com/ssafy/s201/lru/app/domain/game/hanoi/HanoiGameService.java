package com.ssafy.s201.lru.app.domain.game.hanoi;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class HanoiGameService implements GamePayloadGenerator<HanoiGameConfig> {

    private static final int PEG_COUNT = 3;
    private static final int START_PEG = 0;

    @Override
    public GameType supports() {
        return GameType.HANOI;
    }

    @Override
    public HanoiGameData generate(HanoiGameConfig config) {
        validate(config);

        int diskCount = config.diskCount();
        int minMoves = config.minMoves();
        int startPeg = START_PEG;
        int targetPeg = pickTargetPeg(startPeg);

        return new HanoiGameData(
                config.sessionId(),
                config.difficultyLevel(),
                diskCount,
                minMoves,
                config.timeLimitMs(),
                startPeg,
                targetPeg
        );
    }

    private void validate(HanoiGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 3) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 3");
        }
        if (config.diskCount() <= 0) {
            throw new IllegalArgumentException("diskCount must be positive");
        }
        if (config.minMoves() <= 0) {
            throw new IllegalArgumentException("minMoves must be positive");
        }
        if (config.timeLimitMs() <= 0) {
            throw new IllegalArgumentException("timeLimitMs must be positive");
        }
    }

    private int pickTargetPeg(int startPeg) {
        int targetPeg;
        do {
            targetPeg = ThreadLocalRandom.current().nextInt(PEG_COUNT);
        } while (startPeg == targetPeg);
        return targetPeg;
    }
}
