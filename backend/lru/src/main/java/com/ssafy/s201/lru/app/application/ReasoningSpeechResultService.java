package com.ssafy.s201.lru.app.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.app.exception.AppErrorCode;
import com.ssafy.s201.lru.app.infrastructure.repository.ReasoningSpeechResultRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.ReasoningSpeechResultRepository.ProblemResultRow;
import com.ssafy.s201.lru.app.presentation.dto.ReasoningSpeechResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.ReasoningSpeechResultRequest.ReasoningSpeechTrialResult;
import com.ssafy.s201.lru.app.presentation.dto.ReasoningSpeechResultResponse;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Objects;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ReasoningSpeechResultService {

    private static final long REASONING_SPEECH_GAME_ID = 9L;
    private static final String DEFAULT_RESULT_TYPE = "TRIAL";

    private final ReasoningSpeechResultRepository repository;
    private final ObjectMapper objectMapper;

    public ReasoningSpeechResultService(
            ReasoningSpeechResultRepository repository,
            ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public ReasoningSpeechResultResponse saveResults(ReasoningSpeechResultRequest request) {
        long trainingSessionId = parseTrainingSessionId(request == null ? null : request.sessionId());
        long sessionGameId = repository.findSessionGameId(trainingSessionId, REASONING_SPEECH_GAME_ID)
                .orElseThrow(() -> appException(
                        HttpStatus.NOT_FOUND,
                        AppErrorCode.TRAINING_SESSION_NOT_FOUND,
                        "Reasoning speech session game not found",
                        List.of(trainingSessionId, REASONING_SPEECH_GAME_ID)
                ));

        List<ReasoningSpeechTrialResult> results = request == null || request.results() == null
                ? List.of()
                : request.results().stream().filter(Objects::nonNull).toList();

        List<ProblemResultRow> rows = results.stream()
                .map(result -> toRow(trainingSessionId, sessionGameId, result))
                .toList();

        if (!rows.isEmpty()) {
            repository.insertProblemResults(rows);
        }
        repository.markSessionGameCompleted(trainingSessionId, sessionGameId);

        return new ReasoningSpeechResultResponse(
                "received",
                request.sessionId(),
                rows.size()
        );
    }

    private ProblemResultRow toRow(
            long trainingSessionId,
            long sessionGameId,
            ReasoningSpeechTrialResult result
    ) {
        Integer orderNo = result.orderNo() != null ? result.orderNo() : result.resolvedTrialIndex();
        if (orderNo == null || orderNo <= 0) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                    "orderNo or resultPayload.trialIndex is required",
                    List.of(result)
            );
        }
        if (result.isCorrect() == null) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                    "isCorrect is required",
                    List.of(orderNo)
            );
        }

        LocalDateTime now = LocalDateTime.now();
        LocalDateTime startedAt = result.startedAt() == null ? now : result.startedAt();
        LocalDateTime submittedAt = result.submittedAt() == null ? now : result.submittedAt();

        return new ProblemResultRow(
                trainingSessionId,
                sessionGameId,
                REASONING_SPEECH_GAME_ID,
                result.problemId(),
                hasText(result.resultType()) ? result.resultType() : DEFAULT_RESULT_TYPE,
                orderNo,
                result.presentedPayload(),
                resolveSelectedAnswer(result),
                result.isCorrect() ? 1 : 0,
                startedAt,
                submittedAt,
                result.resolvedDurationMs(),
                result.answerChangeCount() == null ? 0 : result.answerChangeCount(),
                writeResultPayload(result.resultPayload())
        );
    }

    private String resolveSelectedAnswer(ReasoningSpeechTrialResult result) {
        if (hasText(result.selectedAnswer())) {
            return result.selectedAnswer();
        }
        if (hasText(result.resolvedSelectedOptionId())) {
            return result.resolvedSelectedOptionId();
        }
        if (result.selectedIndex() != null) {
            return String.valueOf(result.selectedIndex());
        }
        return "NONE";
    }

    private long parseTrainingSessionId(String sessionId) {
        if (!hasText(sessionId)) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.TRAINING_SESSION_NOT_FOUND,
                    "sessionId is required",
                    List.of()
            );
        }
        try {
            long parsed = Long.parseLong(sessionId.trim());
            if (parsed <= 0) {
                throw new NumberFormatException("sessionId must be positive");
            }
            return parsed;
        } catch (NumberFormatException exception) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.TRAINING_SESSION_NOT_FOUND,
                    "sessionId must be a positive number",
                    List.of(sessionId)
            );
        }
    }

    private String writeResultPayload(Object resultPayload) {
        Object payload = resultPayload == null ? objectMapper.createObjectNode() : resultPayload;
        try {
            return objectMapper.writeValueAsString(payload);
        } catch (JsonProcessingException exception) {
            throw appException(
                    HttpStatus.BAD_REQUEST,
                    AppErrorCode.INVALID_GAME_RESULT_PAYLOAD,
                    "resultPayload must be valid JSON",
                    List.of(exception.getMessage())
            );
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private BusinessException appException(
            HttpStatus status,
            AppErrorCode code,
            String message,
            List<Object> details
    ) {
        return new BusinessException(status, code.code(), message, details);
    }
}
