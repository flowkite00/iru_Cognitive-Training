package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.game.support.AssetChoiceGameSupport;
import com.ssafy.s201.lru.app.domain.GameType;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RavenMatrixGameService implements GamePayloadGenerator<RavenMatrixGameConfig> {

    private static final int CHOICE_COUNT = 4;
    private static final String TEMP_IMAGE_URL = "https://picsum.photos/id/237/200/300";

    @Override
    public GameType supports() {
        return GameType.RAVEN_MATRIX;
    }

    @Override
    public RavenMatrixGameData generate(RavenMatrixGameConfig config) {
        validate(config);

        List<Integer> assetIds = AssetChoiceGameSupport.distinctAssetIds(config.assetIds());
        List<RavenMatrixQuestion> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = AssetChoiceGameSupport.pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = AssetChoiceGameSupport.createChoices(
                    assetIds,
                    answerAssetId,
                    CHOICE_COUNT
            );

            questions.add(new RavenMatrixQuestion(
                    order,
                    TEMP_IMAGE_URL,
                    toOptions(choiceAssetIds, answerAssetId)
            ));
        }

        return new RavenMatrixGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                questions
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

    private List<RavenMatrixOption> toOptions(List<Integer> choiceAssetIds, int answerAssetId) {
        List<RavenMatrixOption> options = new ArrayList<>(choiceAssetIds.size());
        for (int index = 0; index < choiceAssetIds.size(); index++) {
            int choiceAssetId = choiceAssetIds.get(index);
            options.add(new RavenMatrixOption(
                    choiceAssetId,
                    index,
                    TEMP_IMAGE_URL,
                    choiceAssetId == answerAssetId
            ));
        }
        return options;
    }
}
