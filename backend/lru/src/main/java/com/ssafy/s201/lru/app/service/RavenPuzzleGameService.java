package com.ssafy.s201.lru.app.service;

import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameData;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameProblem;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RavenPuzzleGameService implements GamePayloadGenerator<RavenPuzzleGameConfig> {

    private static final int CHOICE_COUNT = 4;

    @Override
    public GameType supports() {
        return GameType.RAVEN_PUZZLE;
    }

    @Override
    public RavenPuzzleGameData generate(RavenPuzzleGameConfig config) {
        validate(config);

        List<Integer> assetIds = AssetChoiceGameSupport.distinctAssetIds(config.assetIds());
        List<RavenPuzzleGameProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = AssetChoiceGameSupport.pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = AssetChoiceGameSupport.createChoices(
                    assetIds,
                    answerAssetId,
                    CHOICE_COUNT
            );

            problems.add(new RavenPuzzleGameProblem(
                    order,
                    answerAssetId,
                    answerAssetId,
                    choiceAssetIds
            ));
        }

        return new RavenPuzzleGameData(
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                problems
        );
    }

    private void validate(RavenPuzzleGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        AssetChoiceGameSupport.validateBaseConfig(
                config.assetIds(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT
        );
    }
}
