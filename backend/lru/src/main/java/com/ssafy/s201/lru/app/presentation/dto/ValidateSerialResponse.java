package com.ssafy.s201.lru.app.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;

public record ValidateSerialResponse(
        String status,
        String serialType,
        Long childId,
        Long trainingAssignmentId,
        String executionMode,
        LocalDateTime dueAt,
        List<AssignedTrainingGame> games
) {
}
