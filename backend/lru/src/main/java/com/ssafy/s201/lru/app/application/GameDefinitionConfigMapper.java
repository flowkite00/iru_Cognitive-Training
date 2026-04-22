package com.ssafy.s201.lru.app.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameConfig;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;

@Component
public class GameDefinitionConfigMapper {

    private static final Map<GameType, List<Integer>> TEMP_ASSET_IDS_BY_GAME_TYPE = Map.of(
            GameType.N_BACK, List.of(1, 2, 3, 4),
            GameType.SHADOW, List.of(11, 12, 13, 14, 15, 16),
            GameType.RAVEN_MATRIX, List.of(21, 22, 23, 24, 25, 26),
            GameType.RAVEN_PUZZLE, List.of(31, 32, 33, 34, 35, 36)
    );

    public List<TrainingGameAssembler.GameConfigSpec<?>> toSpecs(
            List<GameDefinition> definitions,
            Map<GameType, Integer> difficultyLevels,
            List<ReasoningSpeechSource> reasoningSpeechSources
    ) {
        List<TrainingGameAssembler.GameConfigSpec<?>> specs = new ArrayList<>();

        for (GameDefinition definition : definitions) {
            Integer difficultyLevel = difficultyLevels.get(definition.gameType());
            if (difficultyLevel == null) {
                continue;
            }

            specs.add(new TrainingGameAssembler.GameConfigSpec<>(
                    definition.gameId(),
                    definition.gameType(),
                    toConfig(definition, difficultyLevel, reasoningSpeechSources)
            ));
        }

        return specs;
    }

    private Object toConfig(
            GameDefinition definition,
            int difficultyLevel,
            List<ReasoningSpeechSource> reasoningSpeechSources
    ) {
        JsonNode levelConfig = getLevelConfig(definition, difficultyLevel);
        int problemCount = getProblemCount(definition, difficultyLevel);

        return switch (definition.gameType()) {
            case N_BACK -> new NBackGameConfig(
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case SHADOW -> new ShadowGameConfig(
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "choiceCount"),
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case RAVEN_MATRIX -> new RavenMatrixGameConfig(
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case RAVEN_PUZZLE -> new RavenPuzzleGameConfig(
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case TAP_ON_SOUND -> new TapOnSoundGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "go_rate"),
                    getRequiredInt(levelConfig, "jiter_min_ms", "jitter_min_ms"),
                    getRequiredInt(levelConfig, "jiter_max_ms", "jitter_max_ms"),
                    getRequiredInt(levelConfig, "response_time_ms")
            );
            case REASONING_SPEECH -> new ReasoningSpeechGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms"),
                    reasoningSpeechSources
            );
            default -> throw invalidConfig(definition, "Unsupported DB-backed game type");
        };
    }

    private JsonNode getLevelConfig(GameDefinition definition, int difficultyLevel) {
        JsonNode levelConfig = definition.gameConfig()
                .path("level_configs")
                .path(String.valueOf(difficultyLevel));

        if (levelConfig.isMissingNode() || levelConfig.isNull()) {
            throw invalidConfig(definition, "Missing level_configs for difficulty " + difficultyLevel);
        }

        return levelConfig;
    }

    private int getProblemCount(GameDefinition definition, int difficultyLevel) {
        JsonNode levelNode = definition.problemCount()
                .path(String.valueOf(difficultyLevel));
        JsonNode countNode = levelNode.path("count");
        if (countNode.isInt()) {
            return countNode.asInt();
        }

        JsonNode minNode = levelNode.path("min");
        JsonNode maxNode = levelNode.path("max");
        if (minNode.isInt() && maxNode.isInt()) {
            int min = minNode.asInt();
            int max = maxNode.asInt();
            if (min > max) {
                throw invalidConfig(definition, "problem_count min must be less than or equal to max");
            }
            return ThreadLocalRandom.current().nextInt(min, max + 1);
        }

        throw invalidConfig(definition, "problem_count must contain either {count:number} or {min:number,max:number}");
    }

    private List<Integer> getTempAssetIds(GameType gameType) {
        List<Integer> assetIds = TEMP_ASSET_IDS_BY_GAME_TYPE.get(gameType);
        if (assetIds != null) {
            return assetIds;
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Temporary assetIds are not configured for game type: " + gameType,
                List.of()
        );
    }

    private int getRequiredInt(JsonNode node, String... fieldNames) {
        for (String fieldName : fieldNames) {
            JsonNode value = node.path(fieldName);
            if (value.isInt()) {
                return value.asInt();
            }
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Missing integer field in game_config: " + String.join(", ", fieldNames),
                List.of()
        );
    }

    private BusinessException invalidConfig(GameDefinition definition, String message) {
        return new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                definition.gameType() + " config is invalid: " + message,
                List.of(definition.gameId())
        );
    }
}
