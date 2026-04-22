package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.game.support.AssetChoiceGameSupport;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameData;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameProblem;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RavenMatrixGameService implements GamePayloadGenerator<RavenMatrixGameConfig> {

    private static final int CHOICE_COUNT = 4;

    @Override
    public GameType supports() {
        return GameType.RAVEN_MATRIX;
    }

    @Override
    public RavenMatrixGameData generate(RavenMatrixGameConfig config) {
        validate(config);

        List<Integer> assetIds = AssetChoiceGameSupport.distinctAssetIds(config.assetIds());
        List<RavenMatrixGameProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = AssetChoiceGameSupport.pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = AssetChoiceGameSupport.createChoices(
                    assetIds,
                    answerAssetId,
                    CHOICE_COUNT
            );

            problems.add(new RavenMatrixGameProblem(
                    order,
                    answerAssetId,
                    answerAssetId,
                    choiceAssetIds
            ));
        }

        return new RavenMatrixGameData(
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                problems
        );
    }

    private void validate(RavenMatrixGameConfig config) {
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
