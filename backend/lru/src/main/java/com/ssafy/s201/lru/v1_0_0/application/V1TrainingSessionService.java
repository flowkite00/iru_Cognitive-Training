package com.ssafy.s201.lru.v1_0_0.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.ssafy.s201.lru.app.application.GameDefinitionService;
import com.ssafy.s201.lru.app.application.TrainingGameAssembler;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.presentation.dto.SelectedGame;
import com.ssafy.s201.lru.counselor.application.StoredAiSessionReportAsyncService;
import com.ssafy.s201.lru.global.exception.BusinessException;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1ChildRepository;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionRepository;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionRepository.V1SessionCompletionRecord;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionRepository.V1SessionGameRecord;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1CompleteTrainingSessionRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1CompleteTrainingSessionResponse;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartTrainingSessionRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1TrainingSessionResponse;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1TrainingSessionResponse.V1GameLevelPayload;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1TrainingSessionResponse.V1SelectedGame;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

@Service
public class V1TrainingSessionService {

    private static final int TEMP_DISABLED_SHADOW_DIFFICULTY_LEVEL = 3;
    private static final int TEMP_HANOI_DIFFICULTY_LEVEL = 3;
    private static final int TEMP_DIGIT_SPAN_MAX_DIFFICULTY_LEVEL = 3;

    private static final Map<Integer, List<GameType>> SESSION_GAME_TYPES = Map.of(
            1, List.of(
                    GameType.GO_NOGO,
                    GameType.N_BACK,
                    GameType.VOCABULARY_COMPREHENSION,
                    GameType.HANOI
            ),
            2, List.of(
                    GameType.TAP_ON_SOUND,
                    GameType.STAR_POSITION_MEMORY,
                    GameType.REASONING_SPEECH,
                    GameType.RAVEN_MATRIX
            ),
            3, List.of(
                    GameType.SHADOW,
                    GameType.DIGIT_SPAN,
                    GameType.SOCIAL_SKILL,
                    GameType.RAVEN_PUZZLE
            )
    );

    private final GameDefinitionService gameDefinitionService;
    private final V1GameDefinitionConfigMapper v1GameDefinitionConfigMapper;
    private final V1ChildRepository childRepository;
    private final TrainingGameAssembler trainingGameAssembler;
    private final V1TrainingSessionRepository v1TrainingSessionRepository;
    private final StoredAiSessionReportAsyncService storedAiSessionReportAsyncService;

    public V1TrainingSessionService(
            GameDefinitionService gameDefinitionService,
            V1GameDefinitionConfigMapper v1GameDefinitionConfigMapper,
            V1ChildRepository childRepository,
            TrainingGameAssembler trainingGameAssembler,
            V1TrainingSessionRepository v1TrainingSessionRepository,
            StoredAiSessionReportAsyncService storedAiSessionReportAsyncService
    ) {
        this.gameDefinitionService = gameDefinitionService;
        this.v1GameDefinitionConfigMapper = v1GameDefinitionConfigMapper;
        this.childRepository = childRepository;
        this.trainingGameAssembler = trainingGameAssembler;
        this.v1TrainingSessionRepository = v1TrainingSessionRepository;
        this.storedAiSessionReportAsyncService = storedAiSessionReportAsyncService;
    }

    public V1TrainingSessionResponse startSession(Integer sessionNo, V1StartTrainingSessionRequest request) {
        long childId = validateAndGetChildId(request);
        List<GameType> sessionGameTypes = getSessionGameTypes(sessionNo);
        Map<GameType, GameDefinition> definitionsByType = gameDefinitionService.getActiveSupportedGames().stream()
                .collect(Collectors.toMap(GameDefinition::gameType, Function.identity()));

        List<V1SelectedGame> preparedGames = new ArrayList<>();
        for (GameType gameType : sessionGameTypes) {
            GameDefinition definition = definitionsByType.get(gameType);
            if (definition == null) {
                throw new BusinessException(
                        HttpStatus.INTERNAL_SERVER_ERROR,
                        "V1_GAME_DEFINITION_NOT_FOUND",
                        "Active game definition is missing: " + gameType,
                        List.of(gameType.name())
                );
            }
            preparedGames.add(createSelectedGame(definition));
        }

        long trainingSessionId = v1TrainingSessionRepository.insertStartedSession(childId);
        List<V1SelectedGame> games = new ArrayList<>();
        for (int index = 0; index < preparedGames.size(); index++) {
            V1SelectedGame preparedGame = preparedGames.get(index);
            int gameOrder = index + 1;
            V1SessionGameRecord sessionGame = v1TrainingSessionRepository.insertSessionGame(
                    trainingSessionId,
                    preparedGame.gameId(),
                    gameOrder
            );
            games.add(new V1SelectedGame(
                    sessionGame.sessionGameId(),
                    preparedGame.gameId(),
                    sessionGame.domainId(),
                    preparedGame.gameType(),
                    sessionGame.gameOrder(),
                    preparedGame.levels()
            ));
        }
        return new V1TrainingSessionResponse("started", trainingSessionId, childId, sessionNo, games);
    }

    @Transactional
    public V1CompleteTrainingSessionResponse completeSession(
            Long trainingSessionId,
            V1CompleteTrainingSessionRequest request
    ) {
        long validTrainingSessionId = validateTrainingSessionId(trainingSessionId);
        Integer totalDurationSeconds = validateTotalDurationSeconds(request);

        V1SessionCompletionRecord completionRecord = v1TrainingSessionRepository.findSessionCompletionRecord(
                validTrainingSessionId
        ).orElseThrow(() -> new BusinessException(
                HttpStatus.NOT_FOUND,
                "V1_TRAINING_SESSION_NOT_FOUND",
                "trainingSessionId does not exist",
                List.of(validTrainingSessionId)
        ));

        if (completionRecord.isCompleted()) {
            return new V1CompleteTrainingSessionResponse(
                    "completed",
                    validTrainingSessionId,
                    totalDurationSeconds
            );
        }

        int updatedCount = v1TrainingSessionRepository.completeTrainingSession(
                validTrainingSessionId,
                totalDurationSeconds
        );
        if (updatedCount == 0) {
            return new V1CompleteTrainingSessionResponse(
                    "completed",
                    validTrainingSessionId,
                    totalDurationSeconds
            );
        }

        scheduleStoredAiReportCreationAfterCommit(validTrainingSessionId);

        return new V1CompleteTrainingSessionResponse(
                "completed",
                validTrainingSessionId,
                totalDurationSeconds
        );
    }

    private long validateTrainingSessionId(Long trainingSessionId) {
        if (trainingSessionId == null || trainingSessionId <= 0) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_INVALID_TRAINING_SESSION_ID",
                    "trainingSessionId must be positive",
                    List.of(trainingSessionId)
            );
        }
        return trainingSessionId;
    }

    private void scheduleStoredAiReportCreationAfterCommit(long trainingSessionId) {
        if (!TransactionSynchronizationManager.isSynchronizationActive()) {
            storedAiSessionReportAsyncService.createReportAsync(trainingSessionId);
            return;
        }

        TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
            @Override
            public void afterCommit() {
                storedAiSessionReportAsyncService.createReportAsync(trainingSessionId);
            }
        });
    }

    private Integer validateTotalDurationSeconds(V1CompleteTrainingSessionRequest request) {
        if (request == null || request.totalDurationSeconds() == null) {
            return null;
        }
        if (request.totalDurationSeconds() < 0) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_INVALID_TOTAL_DURATION_SECONDS",
                    "totalDurationSeconds must be greater than or equal to 0",
                    List.of(request.totalDurationSeconds())
            );
        }
        return request.totalDurationSeconds();
    }

    private long validateAndGetChildId(V1StartTrainingSessionRequest request) {
        if (request == null || request.childId() == null) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_CHILD_ID_REQUIRED",
                    "childId is required",
                    List.of()
            );
        }
        if (request.childId() <= 0) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_INVALID_CHILD_ID",
                    "childId must be positive",
                    List.of(request.childId())
            );
        }
        if (!childRepository.existsById(request.childId())) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_CHILD_NOT_FOUND",
                    "childId does not exist",
                    List.of(request.childId())
            );
        }
        return request.childId();
    }

    private List<GameType> getSessionGameTypes(Integer sessionNo) {
        List<GameType> gameTypes = SESSION_GAME_TYPES.get(sessionNo);
        if (gameTypes == null) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_INVALID_SESSION_NO",
                    "sessionNo must be one of 1, 2, 3",
                    List.of(sessionNo)
            );
        }
        return gameTypes;
    }

    private V1SelectedGame createSelectedGame(GameDefinition definition) {
        Map<Integer, Integer> problemCountsByLevel = calculateSampleProblemCounts(definition);
        List<V1GameLevelPayload> levels = new ArrayList<>();

        for (Map.Entry<Integer, Integer> entry : problemCountsByLevel.entrySet()) {
            int difficultyLevel = entry.getKey();
            int problemCount = entry.getValue();
            TrainingGameAssembler.GameConfigSpec<?> spec = createSpec(definition, difficultyLevel, problemCount);
            SelectedGame selectedGame = trainingGameAssembler.assemble(List.of(spec)).get(0);

            levels.add(new V1GameLevelPayload(
                    difficultyLevel,
                    problemCount,
                    selectedGame.payload()
            ));
        }

        return new V1SelectedGame(null, definition.gameId(), null, definition.gameType(), null, levels);
    }

    private TrainingGameAssembler.GameConfigSpec<?> createSpec(
            GameDefinition definition,
            int difficultyLevel,
            int problemCount
    ) {
        if (definition.gameType() == GameType.DIGIT_SPAN) {
            int forwardProblemCount = Math.max(1, (problemCount + 1) / 2);
            int backwardProblemCount = Math.max(1, problemCount / 2);
            return v1GameDefinitionConfigMapper.toDigitSpanSpec(
                    definition,
                    difficultyLevel,
                    forwardProblemCount,
                    backwardProblemCount
            );
        }

        return v1GameDefinitionConfigMapper.toSpec(
                definition,
                difficultyLevel,
                problemCount
        );
    }

    private Map<Integer, Integer> calculateSampleProblemCounts(GameDefinition definition) {
        List<Integer> levels = readEnabledDifficultyLevels(definition);
        if (levels.isEmpty()) {
            throw new BusinessException(
                    HttpStatus.INTERNAL_SERVER_ERROR,
                    "V1_GAME_LEVEL_NOT_FOUND",
                    definition.gameType() + " does not have level_configs",
                    List.of(definition.gameId())
            );
        }

        int totalProblemCount = levels.stream()
                .mapToInt(level -> readProblemCount(definition, level))
                .sum();
        int levelCount = levels.size();
        int targetTotal = Math.max(levelCount, Math.round(totalProblemCount / (float) levelCount));
        if (definition.gameType() == GameType.DIGIT_SPAN) {
            targetTotal = Math.max(levelCount * 2, targetTotal);
            return distributeProblemCountsWithRemainderToLastLevel(levels, targetTotal);
        }

        return distributeProblemCounts(levels, targetTotal);
    }

    private List<Integer> readEnabledDifficultyLevels(GameDefinition definition) {
        List<Integer> levels = readDifficultyLevels(definition);
        if (definition.gameType() == GameType.HANOI) {
            return levels.stream()
                    .filter(level -> level == TEMP_HANOI_DIFFICULTY_LEVEL)
                    .toList();
        }
        if (definition.gameType() == GameType.DIGIT_SPAN) {
            return levels.stream()
                    .filter(level -> level <= TEMP_DIGIT_SPAN_MAX_DIFFICULTY_LEVEL)
                    .toList();
        }
        if (definition.gameType() != GameType.SHADOW) {
            return levels;
        }

        return levels.stream()
                .filter(level -> level != TEMP_DISABLED_SHADOW_DIFFICULTY_LEVEL)
                .toList();
    }

    private List<Integer> readDifficultyLevels(GameDefinition definition) {
        JsonNode levelConfigs = definition.gameConfig().path("level_configs");
        if (!levelConfigs.isObject()) {
            return List.of();
        }

        List<Integer> levels = new ArrayList<>();
        Iterator<String> fieldNames = levelConfigs.fieldNames();
        while (fieldNames.hasNext()) {
            String fieldName = fieldNames.next();
            try {
                levels.add(Integer.parseInt(fieldName));
            } catch (NumberFormatException ignored) {
                // Ignore non-numeric level keys.
            }
        }

        return levels.stream()
                .sorted(Comparator.naturalOrder())
                .toList();
    }

    private int readProblemCount(GameDefinition definition, int difficultyLevel) {
        if (definition.gameType() == GameType.HANOI) {
            return 1;
        }

        JsonNode levelNode = definition.problemCount().path(String.valueOf(difficultyLevel));
        if (definition.gameType() == GameType.DIGIT_SPAN) {
            int forwardCount = readRequiredCountField(definition, levelNode, "forward");
            int backwardCount = readRequiredCountField(definition, levelNode, "backward");
            return forwardCount + backwardCount;
        }

        JsonNode countNode = levelNode.path("count");
        if (countNode.isInt()) {
            return countNode.asInt();
        }

        JsonNode minNode = levelNode.path("min");
        JsonNode maxNode = levelNode.path("max");
        if (minNode.isInt() && maxNode.isInt()) {
            return Math.round((minNode.asInt() + maxNode.asInt()) / 2.0f);
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "V1_INVALID_PROBLEM_COUNT",
                definition.gameType() + " problem_count is invalid for difficulty " + difficultyLevel,
                List.of(definition.gameId())
        );
    }

    private int readRequiredCountField(GameDefinition definition, JsonNode levelNode, String fieldName) {
        JsonNode countNode = levelNode.path(fieldName);
        if (countNode.isInt()) {
            return countNode.asInt();
        }

        throw new BusinessException(
                HttpStatus.INTERNAL_SERVER_ERROR,
                "V1_INVALID_PROBLEM_COUNT",
                definition.gameType() + " problem_count is missing field: " + fieldName,
                List.of(definition.gameId())
        );
    }

    private Map<Integer, Integer> distributeProblemCounts(List<Integer> levels, int targetTotal) {
        int baseCount = targetTotal / levels.size();
        Map<Integer, Integer> result = new LinkedHashMap<>();

        for (int level : levels) {
            result.put(level, baseCount);
        }

        return result;
    }

    private Map<Integer, Integer> distributeProblemCountsWithRemainderToLastLevel(
            List<Integer> levels,
            int targetTotal
    ) {
        int baseCount = targetTotal / levels.size();
        int remainder = targetTotal % levels.size();
        Map<Integer, Integer> result = new LinkedHashMap<>();

        for (int index = 0; index < levels.size(); index++) {
            int problemCount = baseCount + (index == levels.size() - 1 ? remainder : 0);
            result.put(levels.get(index), problemCount);
        }

        return result;
    }
}
