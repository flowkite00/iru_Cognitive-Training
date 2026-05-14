package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record ActiveTrainingSessionResponse(
        String status,
        List<ActiveTrainingGame> games,
        Long trainingSessionId,
        Long childId,
        Long trainingAssignmentId,
        List<Long> completedSessionGameIds,
        Long nextSessionGameId
) {
}
