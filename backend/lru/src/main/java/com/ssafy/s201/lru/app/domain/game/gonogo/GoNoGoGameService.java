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
        int problemCount = config.problemCount();
        int goRate = config.goRate();
        int sdMs = config.sdMs();
        int isiMs = config.isiMs();

        List<GoNoGoStimulusType> stimulusTypes = createStimulusTypes(problemCount, goRate);
        List<GoNoGoProblem> questions = new ArrayList<>(problemCount);

        for (int order = 0; order < stimulusTypes.size(); order++) {
            GoNoGoStimulusType stimulusType = stimulusTypes.get(order);

            questions.add(new GoNoGoProblem(
                    order,
                    stimulusType == GoNoGoStimulusType.GO
            ));
        }

        return new GoNoGoGameData(
                config.sessionId(),
                level,
                problemCount,
                goRate,
                sdMs,
                isiMs,
                FIXATION_MS,
                questions
        );
    }

    private void validate(GoNoGoGameConfig config) {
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
        if (config.sdMs() <= 0) {
            throw new IllegalArgumentException("sdMs must be positive");
        }
        if (config.isiMs() <= 0) {
            throw new IllegalArgumentException("isiMs must be positive");
        }
        if (config.goAssetIds() == null || config.goAssetIds().isEmpty()) {
            throw new IllegalArgumentException("goAssetIds must not be empty");
        }
        if (config.noGoAssetIds() == null || config.noGoAssetIds().isEmpty()) {
            throw new IllegalArgumentException("noGoAssetIds must not be empty");
        }
    }

    private List<GoNoGoStimulusType> createStimulusTypes(int problemCount, int goRate) {
        int goCount = Math.round(problemCount * (goRate / 100.0f));
        int noGoCount = problemCount - goCount;

        List<GoNoGoStimulusType> stimulusTypes = new ArrayList<>(problemCount);
        for (int index = 0; index < goCount; index++) {
            stimulusTypes.add(GoNoGoStimulusType.GO);
        }
        for (int index = 0; index < noGoCount; index++) {
            stimulusTypes.add(GoNoGoStimulusType.NOGO);
        }

        Collections.shuffle(stimulusTypes);
        return stimulusTypes;
    }

}
