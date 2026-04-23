package com.ssafy.s201.lru.app.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameConfig;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameConfig;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameConfig;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameConfig;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillSource;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameConfig;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameConfig;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularySource;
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
            GameType.N_BACK, List.of(1, 2, 3),
            GameType.SHADOW, List.of(11, 12, 13, 14, 15, 16),
            GameType.RAVEN_MATRIX, List.of(21, 22, 23, 24, 25, 26),
            GameType.RAVEN_PUZZLE, List.of(31, 32, 33, 34, 35, 36),
            GameType.STAR_POSITION_MEMORY, List.of(101, 102, 103),
            GameType.HANOI, List.of(301, 302, 303, 304, 305),
            GameType.GO_NOGO, List.of(401),
            GameType.TAP_ON_SOUND, List.of()
    );

    private static final Map<GameType, List<Integer>> TEMP_DISTRACTOR_ASSET_IDS_BY_GAME_TYPE = Map.of(
            GameType.STAR_POSITION_MEMORY, List.of(201, 202, 203),
            GameType.GO_NOGO, List.of(501)
    );

    public List<TrainingGameAssembler.GameConfigSpec<?>> toSpecs(
            List<GameDefinition> definitions,
            Map<GameType, Integer> difficultyLevels,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        List<TrainingGameAssembler.GameConfigSpec<?>> specs = new ArrayList<>();

        for (GameDefinition definition : definitions) {
            Integer difficultyLevel = difficultyLevels.get(definition.gameType());
            if (difficultyLevel == null) {
                continue;
            }

            if (definition.gameType() == GameType.DIGIT_SPAN) {
                specs.addAll(toDigitSpanSpecs(definition, difficultyLevel));
                continue;
            }

            specs.add(new TrainingGameAssembler.GameConfigSpec<>(
                    definition.gameId(),
                    definition.gameType(),
                    toConfig(
                            definition,
                            difficultyLevel,
                            reasoningSpeechSources,
                            vocabularySources,
                            socialSkillSources
                    )
            ));
        }

        return specs;
    }

    private Object toConfig(
            GameDefinition definition,
            int difficultyLevel,
            List<ReasoningSpeechSource> reasoningSpeechSources,
            List<VocabularySource> vocabularySources,
            List<SocialSkillSource> socialSkillSources
    ) {
        JsonNode levelConfig = getLevelConfig(definition, difficultyLevel);
        int problemCount = getProblemCount(definition, difficultyLevel);

        return switch (definition.gameType()) {
            case GO_NOGO -> new GoNoGoGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "sd_ms"),
                    getRequiredInt(levelConfig, "isi_ms"),
                    getTempAssetIds(definition.gameType()),
                    getTempDistractorAssetIds(definition.gameType())
            );
            case N_BACK -> new NBackGameConfig(
                    null,
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms"),
                    getRequiredInt(levelConfig.path("checkPer"), "min"),
                    getRequiredInt(levelConfig.path("checkPer"), "max"),
                    getBackLevelMin(levelConfig),
                    getBackLevelMax(levelConfig)
            );
            case SHADOW -> new ShadowGameConfig(
                    null,
                    definition.gameId(),
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "choiceCount"),
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case RAVEN_MATRIX -> new RavenMatrixGameConfig(
                    null,
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case RAVEN_PUZZLE -> new RavenPuzzleGameConfig(
                    null,
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms")
            );
            case TAP_ON_SOUND -> new TapOnSoundGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "go_rate"),
                    getRequiredInt(levelConfig, "jitter_min_ms"),
                    getRequiredInt(levelConfig, "jitter_max_ms"),
                    getRequiredInt(levelConfig, "response_time_ms")
            );
            case STAR_POSITION_MEMORY -> new StarPositionMemoryGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "item_count"),
                    getRequiredBoolean(levelConfig, "has_distractor"),
                    getRequiredInt(levelConfig, "display_time_ms"),
                    getRequiredInt(levelConfig, "response_time_ms"),
                    getTempAssetIds(definition.gameType()),
                    getTempDistractorAssetIds(definition.gameType())
            );
            case VOCABULARY_COMPREHENSION -> new VocabularyGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms") / 1000,
                    getRequiredInt(levelConfig, "stt_time_ms") / 1000,
                    vocabularySources
            );
            case REASONING_SPEECH -> new ReasoningSpeechGameConfig(
                    null,
                    definition.gameId(),
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "choiceCount"),
                    getRequiredInt(levelConfig, "answer_time_ms"),
                    reasoningSpeechSources
            );
            case SOCIAL_SKILL -> new SocialSkillGameConfig(
                    difficultyLevel,
                    problemCount,
                    getRequiredInt(levelConfig, "answer_time_ms") / 1000,
                    socialSkillSources
            );
            case HANOI -> new HanoiGameConfig(
                    getTempAssetIds(definition.gameType()),
                    difficultyLevel,
                    false,
                    getRequiredInt(levelConfig, "disk_count"),
                    getRequiredInt(levelConfig, "min_moves"),
                    getRequiredInt(levelConfig, "time_limit_ms")
            );
            default -> throw invalidConfig(definition, "Unsupported DB-backed game type");
        };
    }

    private List<TrainingGameAssembler.GameConfigSpec<?>> toDigitSpanSpecs(
            GameDefinition definition,
            int difficultyLevel
    ) {
        JsonNode levelConfig = getLevelConfig(definition, difficultyLevel);

        return List.of(
                new TrainingGameAssembler.GameConfigSpec<>(
                        definition.gameId(),
                        definition.gameType(),
                        new DigitSpanGameConfig(
                                difficultyLevel,
                                false,
                                getProblemCount(definition, difficultyLevel, "forward"),
                                getRequiredInt(levelConfig, "forward_span"),
                                getRequiredInt(levelConfig, "forward_response_ms")
                        )
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        definition.gameId(),
                        definition.gameType(),
                        new DigitSpanGameConfig(
                                difficultyLevel,
                                true,
                                getProblemCount(definition, difficultyLevel, "backward"),
                                getRequiredInt(levelConfig, "backward_span"),
                                getRequiredInt(levelConfig, "backward_response_ms")
                        )
                )
        );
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

    private int getProblemCount(GameDefinition definition, int difficultyLevel, String fieldName) {
        JsonNode value = definition.problemCount()
                .path(String.valueOf(difficultyLevel))
                .path(fieldName);

        if (value.isInt()) {
            return value.asInt();
        }

        throw invalidConfig(definition, "problem_count must contain integer field: " + fieldName);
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

    private List<Integer> getTempDistractorAssetIds(GameType gameType) {
        List<Integer> assetIds = TEMP_DISTRACTOR_ASSET_IDS_BY_GAME_TYPE.get(gameType);
        if (assetIds != null) {
            return assetIds;
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Temporary distractor assetIds are not configured for game type: " + gameType,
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

    private boolean getRequiredBoolean(JsonNode node, String fieldName) {
        JsonNode value = node.path(fieldName);
        if (value.isBoolean()) {
            return value.asBoolean();
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Missing boolean field in game_config: " + fieldName,
                List.of()
        );
    }

    private int getBackLevelMin(JsonNode levelConfig) {
        JsonNode backCount = levelConfig.path("backCount");
        if (backCount.isInt()) {
            return backCount.asInt();
        }

        JsonNode minNode = backCount.path("min");
        if (minNode.isInt()) {
            return minNode.asInt();
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Missing integer field in game_config: backCount.min",
                List.of()
        );
    }

    private int getBackLevelMax(JsonNode levelConfig) {
        JsonNode backCount = levelConfig.path("backCount");
        if (backCount.isInt()) {
            return backCount.asInt();
        }

        JsonNode maxNode = backCount.path("max");
        if (maxNode.isInt()) {
            return maxNode.asInt();
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "INVALID_GAME_CONFIG",
                "Missing integer field in game_config: backCount.max",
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
