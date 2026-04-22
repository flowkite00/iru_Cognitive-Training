package com.ssafy.s201.lru.app.domain.game.gonogo;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameConfig;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameData;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoProblem;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoStimulusType;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class GoNoGoGameService implements GamePayloadGenerator<GoNoGoGameConfig> {

    private static final int FIXATION_MS = 300;

    @Override
    public GameType supports() {
        return GameType.GO_NOGO;
    }

    @Override
    public GoNoGoGameData generate(GoNoGoGameConfig config) {
        validate(config);

        int level = config.difficultyLevel();
        int totalTrials = resolveTotalTrials(level);
        int goRatio = resolveGoRatio(level);
        int sdMs = resolveSdMs(level);
        int isiMs = resolveIsiMs(level);
        int goAssetId = config.goAssetIds().get(0);
        int noGoAssetId = config.noGoAssetIds().get(0);

        List<GoNoGoStimulusType> stimulusTypes = createStimulusTypes(totalTrials, goRatio);
        List<GoNoGoProblem> problems = new ArrayList<>(totalTrials);

        for (int order = 0; order < stimulusTypes.size(); order++) {
            GoNoGoStimulusType stimulusType = stimulusTypes.get(order);
            int assetId = stimulusType == GoNoGoStimulusType.GO ? goAssetId : noGoAssetId;

            problems.add(new GoNoGoProblem(
                    order,
                    stimulusType,
                    assetId,
                    sdMs,
                    isiMs,
                    FIXATION_MS
            ));
        }

        return new GoNoGoGameData(
                level,
                totalTrials,
                goRatio,
                sdMs,
                isiMs,
                FIXATION_MS,
                problems
        );
    }

    private void validate(GoNoGoGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.goAssetIds() == null || config.goAssetIds().isEmpty()) {
            throw new IllegalArgumentException("goAssetIds must not be empty");
        }
        if (config.noGoAssetIds() == null || config.noGoAssetIds().isEmpty()) {
            throw new IllegalArgumentException("noGoAssetIds must not be empty");
        }
    }

    private List<GoNoGoStimulusType> createStimulusTypes(int totalTrials, int goRatio) {
        int goCount = Math.round(totalTrials * (goRatio / 100.0f));
        int noGoCount = totalTrials - goCount;

        List<GoNoGoStimulusType> stimulusTypes = new ArrayList<>(totalTrials);
        for (int index = 0; index < goCount; index++) {
            stimulusTypes.add(GoNoGoStimulusType.GO);
        }
        for (int index = 0; index < noGoCount; index++) {
            stimulusTypes.add(GoNoGoStimulusType.NOGO);
        }

        Collections.shuffle(stimulusTypes);
        return stimulusTypes;
    }

    private int resolveTotalTrials(int level) {
        return switch (level) {
            case 1 -> 30;
            case 2 -> 40;
            case 3 -> 50;
            case 4 -> 60;
            case 5 -> 80;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveGoRatio(int level) {
        return switch (level) {
            case 1 -> 85;
            case 2 -> 80;
            case 3 -> 75;
            case 4 -> 72;
            case 5 -> 70;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveSdMs(int level) {
        return switch (level) {
            case 1 -> 1000;
            case 2 -> 800;
            case 3 -> 700;
            case 4 -> 600;
            case 5 -> 500;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveIsiMs(int level) {
        return switch (level) {
            case 1 -> 1500;
            case 2 -> 1200;
            case 3 -> 1000;
            case 4 -> 800;
            case 5 -> 600;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }
}
