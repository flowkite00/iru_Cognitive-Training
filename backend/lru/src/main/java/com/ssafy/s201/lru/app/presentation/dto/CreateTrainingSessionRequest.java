package com.ssafy.s201.lru.app.presentation.dto;

public record CreateTrainingSessionRequest(
        Long childId,
        Long trainingAssignmentId
) {
}
