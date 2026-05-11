package com.ssafy.s201.lru.v1_0_0.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ArrayNode;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.global.exception.BusinessException;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository.V1ProblemResultRow;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest.V1ProblemResult;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsResponse;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class V1TrainingSessionResultService {

    private static final String DEFAULT_RESULT_TYPE = "TRIAL";
    private static final String GENERATED_GAME_RESULT_TYPE = "GAME_RESULT";
    private static final Map<Long, GameType> GAME_TYPE_BY_GAME_ID = Map.ofEntries(
            Map.entry(1L, GameType.GO_NOGO),
            Map.entry(2L, GameType.TAP_ON_SOUND),
            Map.entry(3L, GameType.SHADOW),
            Map.entry(4L, GameType.N_BACK),
            Map.entry(5L, GameType.STAR_POSITION_MEMORY),
            Map.entry(6L, GameType.DIGIT_SPAN),
            Map.entry(7L, GameType.SOCIAL_SKILL),
            Map.entry(8L, GameType.VOCABULARY_COMPREHENSION),
            Map.entry(9L, GameType.REASONING_SPEECH),
            Map.entry(10L, GameType.HANOI),
            Map.entry(11L, GameType.RAVEN_MATRIX),
            Map.entry(12L, GameType.RAVEN_PUZZLE)
    );
    private static final Set<GameType> GENERATED_GAME_TYPES = Set.of(
            GameType.GO_NOGO,
            GameType.TAP_ON_SOUND,
            GameType.N_BACK,
            GameType.STAR_POSITION_MEMORY,
            GameType.DIGIT_SPAN,
            GameType.HANOI
    );
    private static final Set<GameType> DIFFICULTY_GROUPED_GENERATED_GAME_TYPES = Set.of(
            GameType.GO_NOGO,
            GameType.TAP_ON_SOUND,
            GameType.N_BACK,
            GameType.STAR_POSITION_MEMORY,
            GameType.DIGIT_SPAN
    );

    private final V1TrainingSessionResultRepository resultRepository;
    private final ObjectMapper objectMapper;

    public V1TrainingSessionResultService(
            V1TrainingSessionResultRepository resultRepository,
            ObjectMapper objectMapper
    ) {
        this.resultRepository = resultRepository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public V1SaveGameResultsResponse saveGameResults(
            Long trainingSessionId,
            Long sessionGameId,
            V1SaveGameResultsRequest request
    ) {
        validateIds(trainingSessionId, sessionGameId, request);
        List<V1ProblemResult> results = request.results() == null ? List.of() : request.results();

        List<V1ProblemResultRow> rows = toRows(trainingSessionId, sessionGameId, request.gameId(), results);

        if (!rows.isEmpty()) {
            resultRepository.insertProblemResults(rows);
        }
        resultRepository.markSessionGameCompleted(trainingSessionId, sessionGameId);

        return new V1SaveGameResultsResponse(
                "received",
                trainingSessionId,
                sessionGameId,
                request.gameId(),
                rows.size()
        );
    }

    private List<V1ProblemResultRow> toRows(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            List<V1ProblemResult> results
    ) {
        if (isGeneratedGame(gameId) && !results.isEmpty()) {
            if (isDifficultyGroupedGeneratedGame(gameId)) {
                return toGeneratedGameRowsByDifficulty(trainingSessionId, sessionGameId, gameId, results);
            }
            return List.of(toGeneratedGameRow(trainingSessionId, sessionGameId, gameId, results));
        }

        return results.stream()
                .map(result -> toRow(trainingSessionId, sessionGameId, gameId, result))
                .toList();
    }

    private void validateIds(
            Long trainingSessionId,
            Long sessionGameId,
            V1SaveGameResultsRequest request
    ) {
        if (trainingSessionId == null || trainingSessionId <= 0) {
            throw badRequest("V1_INVALID_TRAINING_SESSION_ID", "trainingSessionId must be positive", trainingSessionId);
        }
        if (sessionGameId == null || sessionGameId <= 0) {
            throw badRequest("V1_INVALID_SESSION_GAME_ID", "sessionGameId must be positive", sessionGameId);
        }
        if (request == null || request.gameId() == null) {
            throw badRequest("V1_GAME_ID_REQUIRED", "gameId is required", List.of());
        }
        if (request.gameId() <= 0) {
            throw badRequest("V1_INVALID_GAME_ID", "gameId must be positive", request.gameId());
        }
    }

    private V1ProblemResultRow toRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            V1ProblemResult result
    ) {
        if (result == null) {
            throw badRequest("V1_INVALID_RESULT", "result item must not be null", List.of());
        }
        if (result.orderNo() == null || result.orderNo() <= 0) {
            throw badRequest("V1_INVALID_ORDER_NO", "orderNo must be positive", result.orderNo());
        }
        if (result.isCorrect() == null) {
            throw badRequest("V1_IS_CORRECT_REQUIRED", "isCorrect is required", List.of(result.orderNo()));
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startedAt = result.startedAt() == null ? now : result.startedAt();
        LocalDateTime submittedAt = result.submittedAt() == null ? now : result.submittedAt();

        return new V1ProblemResultRow(
                trainingSessionId,
                sessionGameId,
                gameId,
                result.problemId(),
                hasText(result.resultType()) ? result.resultType() : DEFAULT_RESULT_TYPE,
                result.orderNo(),
                result.presentedPayload(),
                result.selectedAnswer(),
                result.isCorrect() ? 1 : 0,
                startedAt,
                submittedAt,
                result.durationMs(),
                result.answerChangeCount() == null ? 0 : result.answerChangeCount(),
                writeResultPayload(result.resultPayload())
        );
    }

    private V1ProblemResultRow toGeneratedTrialRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            V1ProblemResult result
    ) {
        V1ProblemResultRow row = toRow(trainingSessionId, sessionGameId, gameId, result);
        if (row.problemId() != null) {
            return row;
        }

        Long problemId = resolveGeneratedProblemId(gameId, List.of(result));
        return new V1ProblemResultRow(
                row.trainingSessionId(),
                row.sessionGameId(),
                row.gameId(),
                problemId,
                row.resultType(),
                row.orderNo(),
                row.presentedPayload(),
                row.selectedAnswer(),
                row.isCorrect(),
                row.startedAt(),
                row.submittedAt(),
                row.durationMs(),
                row.answerChangeCount(),
                row.resultPayload()
        );
    }

    private V1ProblemResultRow toGeneratedGameRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            List<V1ProblemResult> results
    ) {
        return toGeneratedGameRow(trainingSessionId, sessionGameId, gameId, results, 1);
    }

    private List<V1ProblemResultRow> toGeneratedGameRowsByDifficulty(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            List<V1ProblemResult> results
    ) {
        Map<Integer, List<V1ProblemResult>> resultsByDifficulty = new LinkedHashMap<>();
        for (V1ProblemResult result : results) {
            validateResult(result);
            Integer difficultyLevel = resolveDifficultyLevel(result);
            if (difficultyLevel == null) {
                throw badRequest(
                        "V1_DIFFICULTY_LEVEL_REQUIRED",
                        "difficultyLevel is required for generated game result grouping",
                        List.of(result.orderNo())
                );
            }
            resultsByDifficulty
                    .computeIfAbsent(difficultyLevel, ignored -> new ArrayList<>())
                    .add(result);
        }

        return resultsByDifficulty.entrySet().stream()
                .sorted(Map.Entry.comparingByKey())
                .map(entry -> toGeneratedGameRow(
                        trainingSessionId,
                        sessionGameId,
                        gameId,
                        entry.getValue(),
                        entry.getKey()
                ))
                .toList();
    }

    private V1ProblemResultRow toGeneratedGameRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            List<V1ProblemResult> results,
            Integer orderNo
    ) {
        List<V1ProblemResult> validatedResults = results.stream()
                .peek(this::validateResult)
                .toList();

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startedAt = validatedResults.stream()
                .map(V1ProblemResult::startedAt)
                .filter(value -> value != null)
                .min(LocalDateTime::compareTo)
                .orElse(now);
        LocalDateTime submittedAt = validatedResults.stream()
                .map(V1ProblemResult::submittedAt)
                .filter(value -> value != null)
                .max(LocalDateTime::compareTo)
                .orElse(now);
        int durationMs = validatedResults.stream()
                .map(V1ProblemResult::durationMs)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum();
        int answerChangeCount = validatedResults.stream()
                .map(V1ProblemResult::answerChangeCount)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum();
        long correctCount = validatedResults.stream()
                .filter(result -> Boolean.TRUE.equals(result.isCorrect()))
                .count();
        Integer difficultyLevel = validatedResults.stream()
                .map(this::resolveDifficultyLevel)
                .filter(value -> value != null)
                .findFirst()
                .orElse(null);

        ObjectNode resultPayload = objectMapper.createObjectNode();
        ObjectNode summary = resultPayload.putObject("summary");
        summary.put("totalTrials", validatedResults.size());
        summary.put("correctCount", correctCount);
        summary.put("incorrectCount", validatedResults.size() - correctCount);
        summary.put("accuracy", validatedResults.isEmpty() ? 0.0 : correctCount / (double) validatedResults.size());
        summary.put("durationMs", durationMs);
        summary.put("answerChangeCount", answerChangeCount);
        if (difficultyLevel == null) {
            summary.putNull("difficultyLevel");
        } else {
            summary.put("difficultyLevel", difficultyLevel);
        }

        ArrayNode trials = resultPayload.putArray("trials");
        ArrayNode presentedTrials = objectMapper.createArrayNode();
        for (V1ProblemResult result : validatedResults) {
            ObjectNode trial = toTrialNode(result);
            trials.add(trial);

            ObjectNode presentedTrial = objectMapper.createObjectNode();
            presentedTrial.put("orderNo", result.orderNo());
            presentedTrial.set("presentedPayload", readPayload(result.presentedPayload()));
            presentedTrials.add(presentedTrial);
        }

        ObjectNode presentedPayload = objectMapper.createObjectNode();
        presentedPayload.set("trials", presentedTrials);
        Long problemId = resolveGeneratedProblemId(gameId, validatedResults);

        return new V1ProblemResultRow(
                trainingSessionId,
                sessionGameId,
                gameId,
                problemId,
                GENERATED_GAME_RESULT_TYPE,
                orderNo,
                writeJson(presentedPayload),
                null,
                correctCount == validatedResults.size() ? 1 : 0,
                startedAt,
                submittedAt,
                durationMs,
                answerChangeCount,
                writeJson(resultPayload)
        );
    }

    private V1ProblemResultRow toGeneratedGameResultRow(
            Long trainingSessionId,
            Long sessionGameId,
            Long gameId,
            V1ProblemResult result
    ) {
        V1ProblemResultRow row = toRow(trainingSessionId, sessionGameId, gameId, result);
        if (row.problemId() != null) {
            return row;
        }

        Long problemId = resolveGeneratedProblemId(gameId, List.of(result));
        return new V1ProblemResultRow(
                row.trainingSessionId(),
                row.sessionGameId(),
                row.gameId(),
                problemId,
                row.resultType(),
                row.orderNo(),
                row.presentedPayload(),
                row.selectedAnswer(),
                row.isCorrect(),
                row.startedAt(),
                row.submittedAt(),
                row.durationMs(),
                row.answerChangeCount(),
                row.resultPayload()
        );
    }

    private ObjectNode toTrialNode(V1ProblemResult result) {
        ObjectNode trial = objectMapper.createObjectNode();
        trial.put("orderNo", result.orderNo());
        if (hasText(result.resultType())) {
            trial.put("resultType", result.resultType());
        } else {
            trial.put("resultType", DEFAULT_RESULT_TYPE);
        }
        trial.put("isCorrect", result.isCorrect());
        if (result.startedAt() == null) {
            trial.putNull("orderStartedAt");
        } else {
            trial.put("orderStartedAt", result.startedAt().toString());
        }
        if (result.submittedAt() == null) {
            trial.putNull("orderSubmittedAt");
        } else {
            trial.put("orderSubmittedAt", result.submittedAt().toString());
        }
        if (result.durationMs() == null) {
            trial.putNull("durationMs");
        } else {
            trial.put("durationMs", result.durationMs());
        }
        if (result.answerChangeCount() == null) {
            trial.putNull("answerChangeCount");
        } else {
            trial.put("answerChangeCount", result.answerChangeCount());
        }
        trial.set("presentedPayload", readPayload(result.presentedPayload()));
        if (result.selectedAnswer() == null) {
            trial.putNull("selectedAnswer");
        } else {
            trial.put("selectedAnswer", result.selectedAnswer());
        }
        trial.set("resultPayload", objectMapper.valueToTree(
                result.resultPayload() == null ? objectMapper.createObjectNode() : result.resultPayload()
        ));
        return trial;
    }

    private void validateResult(V1ProblemResult result) {
        if (result == null) {
            throw badRequest("V1_INVALID_RESULT", "result item must not be null", List.of());
        }
        if (result.orderNo() == null || result.orderNo() <= 0) {
            throw badRequest("V1_INVALID_ORDER_NO", "orderNo must be positive", result.orderNo());
        }
        if (result.isCorrect() == null) {
            throw badRequest("V1_IS_CORRECT_REQUIRED", "isCorrect is required", List.of(result.orderNo()));
        }
    }

    private boolean isGeneratedGame(Long gameId) {
        return GENERATED_GAME_TYPES.contains(GAME_TYPE_BY_GAME_ID.get(gameId));
    }

    private boolean isDifficultyGroupedGeneratedGame(Long gameId) {
        return DIFFICULTY_GROUPED_GENERATED_GAME_TYPES.contains(GAME_TYPE_BY_GAME_ID.get(gameId));
    }

    private Long resolveGeneratedProblemId(Long gameId, List<V1ProblemResult> results) {
        Integer difficultyLevel = results.stream()
                .map(this::resolveDifficultyLevel)
                .filter(value -> value != null)
                .findFirst()
                .orElse(null);
        if (difficultyLevel == null) {
            return null;
        }

        return resultRepository.findProblemIdByGameAndDifficulty(gameId, difficultyLevel)
                .orElse(null);
    }

    private Integer resolveDifficultyLevel(V1ProblemResult result) {
        return firstPresent(
                readDifficultyLevel(result.presentedPayload()),
                readDifficultyLevel(result.resultPayload())
        ).orElse(null);
    }

    private Optional<Integer> firstPresent(Integer... values) {
        for (Integer value : values) {
            if (value != null) {
                return Optional.of(value);
            }
        }
        return Optional.empty();
    }

    private Integer readDifficultyLevel(String payload) {
        if (!hasText(payload)) {
            return null;
        }
        try {
            return readDifficultyLevel(objectMapper.readTree(payload));
        } catch (JsonProcessingException ignored) {
            return null;
        }
    }

    private Integer readDifficultyLevel(Object payload) {
        if (payload == null) {
            return null;
        }
        JsonNode node = objectMapper.valueToTree(payload);
        return readDifficultyLevel(node);
    }

    private Integer readDifficultyLevel(JsonNode node) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }

        JsonNode direct = firstExisting(node, "difficultyLevel", "difficulty_level", "level", "difficulty");
        if (direct != null && direct.canConvertToInt()) {
            return direct.asInt();
        }

        JsonNode summary = node.path("summary");
        JsonNode summaryValue = firstExisting(summary, "difficultyLevel", "difficulty_level", "level", "difficulty");
        if (summaryValue != null && summaryValue.canConvertToInt()) {
            return summaryValue.asInt();
        }

        JsonNode config = node.path("config");
        JsonNode configValue = firstExisting(config, "difficultyLevel", "difficulty_level", "level", "difficulty");
        if (configValue != null && configValue.canConvertToInt()) {
            return configValue.asInt();
        }

        JsonNode trials = node.path("trials");
        if (trials.isArray()) {
            for (JsonNode trial : trials) {
                Integer difficultyLevel = readDifficultyLevel(trial);
                if (difficultyLevel != null) {
                    return difficultyLevel;
                }
            }
        }

        return null;
    }

    private JsonNode firstExisting(JsonNode node, String... fieldNames) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return null;
        }
        for (String fieldName : fieldNames) {
            JsonNode value = node.path(fieldName);
            if (!value.isMissingNode() && !value.isNull()) {
                return value;
            }
        }
        return null;
    }

    private JsonNode readPayload(String payload) {
        if (!hasText(payload)) {
            return objectMapper.createObjectNode();
        }
        try {
            return objectMapper.readTree(payload);
        } catch (JsonProcessingException ignored) {
            return objectMapper.getNodeFactory().textNode(payload);
        }
    }

    private String writeResultPayload(Object resultPayload) {
        Object payload = resultPayload == null ? objectMapper.createObjectNode() : resultPayload;
        return writeJson(payload);
    }

    private String writeJson(Object payload) {
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException e) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "V1_INVALID_RESULT_PAYLOAD",
                    "resultPayload must be valid JSON",
                    List.of()
            );
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private BusinessException badRequest(String code, String message, Object detail) {
        return new BusinessException(HttpStatus.BAD_REQUEST, code, message, List.of(detail));
    }
}
