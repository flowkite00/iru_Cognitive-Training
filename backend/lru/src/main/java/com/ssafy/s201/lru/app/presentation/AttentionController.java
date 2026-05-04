package com.ssafy.s201.lru.app.presentation;

import com.ssafy.s201.lru.app.infrastructure.repository.AttentionRepository;
import com.ssafy.s201.lru.app.presentation.dto.AttentionBatchRequest;
import com.ssafy.s201.lru.app.presentation.dto.AttentionBatchResponse;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/app/training-sessions/{trainingSessionId}/attention")
public class AttentionController {

    private static final List<String> INTEGER_ID_FIELDS = List.of(
            "training_session_id",
            "session_game_id",
            "problem_result_id",
            "child_id",
            "domain_id",
            "game_id",
            "difficulty_level"
    );

    private final AttentionRepository attentionRepository;

    public AttentionController(AttentionRepository attentionRepository) {
        this.attentionRepository = attentionRepository;
    }

    @PostMapping("/batch")
    public AttentionBatchResponse receiveAttentionBatch(
            @PathVariable String trainingSessionId,
            @RequestBody AttentionBatchRequest request
    ) {
        validateTrainingSessionId(trainingSessionId, request);

        AttentionRepository.SaveResult result =
                attentionRepository.saveBatch(trainingSessionId, request);

        return new AttentionBatchResponse(
                "received",
                trainingSessionId,
                result.savedSamples(),
                result.savedWindows(),
                result.savedSummaries()
        );
    }

    private void validateTrainingSessionId(
            String trainingSessionId,
            AttentionBatchRequest request
    ) {
        if (!isIntegerText(trainingSessionId)) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "trainingSessionId must be a valid integer"
            );
        }
        if (request == null) {
            throw new ResponseStatusException(
                    HttpStatus.BAD_REQUEST,
                    "attention batch request is required"
            );
        }

        validatePayloadTrainingSessionId(trainingSessionId, request.windows(), "windows");
        validatePayloadTrainingSessionId(trainingSessionId, request.summaries(), "summaries");
        validatePayloadTrainingSessionId(trainingSessionId, request.samples(), "samples");
    }

    private void validatePayloadTrainingSessionId(
            String pathTrainingSessionId,
            List<Map<String, Object>> payloads,
            String fieldName
    ) {
        if (payloads == null) {
            return;
        }

        for (Map<String, Object> payload : payloads) {
            if (payload == null) {
                continue;
            }
            validateIntegerIdFields(payload, fieldName);

            Object payloadTrainingSessionId = payload.get("training_session_id");
            if (
                    payloadTrainingSessionId != null
                            && !pathTrainingSessionId.equals(String.valueOf(payloadTrainingSessionId))
            ) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        fieldName + ".training_session_id must match path trainingSessionId"
                );
            }
        }
    }

    private void validateIntegerIdFields(Map<String, Object> payload, String fieldName) {
        for (String idField : INTEGER_ID_FIELDS) {
            Object value = payload.get(idField);
            if (value != null && !isIntegerText(String.valueOf(value))) {
                throw new ResponseStatusException(
                        HttpStatus.BAD_REQUEST,
                        fieldName + "." + idField + " must be a valid integer"
                );
            }
        }
    }

    private boolean isIntegerText(String value) {
        if (value == null || value.isBlank()) {
            return false;
        }
        try {
            Integer.parseInt(value);
            return true;
        } catch (NumberFormatException ignored) {
            return false;
        }
    }
}
