package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.game.support.AssetChoiceGameSupport;
import com.ssafy.s201.lru.app.domain.GameType;
import java.util.ArrayList;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class RavenPuzzleGameService implements GamePayloadGenerator<RavenPuzzleGameConfig> {

    private static final int CHOICE_COUNT = 4;
    private static final String TEMP_IMAGE_URL = "https://picsum.photos/id/237/200/300";

    @Override
    public GameType supports() {
        return GameType.RAVEN_PUZZLE;
    }

    @Override
    public RavenPuzzleGameData generate(RavenPuzzleGameConfig config) {
        validate(config);

        List<Integer> assetIds = AssetChoiceGameSupport.distinctAssetIds(config.assetIds());
        List<RavenPuzzleQuestion> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = AssetChoiceGameSupport.pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = AssetChoiceGameSupport.createChoices(
                    assetIds,
                    answerAssetId,
                    CHOICE_COUNT
            );

            questions.add(new RavenPuzzleQuestion(
                    order,
                    TEMP_IMAGE_URL,
                    toOptions(choiceAssetIds, answerAssetId)
            ));
        }

        return new RavenPuzzleGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                questions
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

    private List<RavenPuzzleOption> toOptions(List<Integer> choiceAssetIds, int answerAssetId) {
        List<RavenPuzzleOption> options = new ArrayList<>(choiceAssetIds.size());
        for (int index = 0; index < choiceAssetIds.size(); index++) {
            int choiceAssetId = choiceAssetIds.get(index);
            options.add(new RavenPuzzleOption(
                    choiceAssetId,
                    index,
                    TEMP_IMAGE_URL,
                    choiceAssetId == answerAssetId
            ));
        }
        return options;
    }
}
