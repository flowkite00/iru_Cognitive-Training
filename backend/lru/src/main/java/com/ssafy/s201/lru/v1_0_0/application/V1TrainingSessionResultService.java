package com.ssafy.s201.lru.v1_0_0.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.global.exception.BusinessException;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository;
import com.ssafy.s201.lru.v1_0_0.infrastructure.V1TrainingSessionResultRepository.V1ProblemResultRow;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest.V1ProblemResult;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsResponse;
import java.time.LocalDateTime;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class V1TrainingSessionResultService {

    private static final String DEFAULT_RESULT_TYPE = "TRIAL";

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

        List<V1ProblemResultRow> rows = results.stream()
                .map(result -> toRow(trainingSessionId, sessionGameId, request.gameId(), result))
                .toList();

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

    private String writeResultPayload(Object resultPayload) {
        Object payload = resultPayload == null ? objectMapper.createObjectNode() : resultPayload;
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
