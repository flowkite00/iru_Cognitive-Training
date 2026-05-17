package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CounselorTrainingAssignmentDtos {

    private CounselorTrainingAssignmentDtos() {
    }

    public record CreateTrainingAssignmentRequest(
            String executionMode,
            LocalDate dueDate,
            List<CreateTrainingAssignmentItemRequest> items
    ) {
    }

    public record CreateTrainingAssignmentItemRequest(
            Long domainId,
            Long gameId,
            Integer difficultyLevelSnapshot
    ) {
    }

    public record TrainingAssignmentDetailResponse(
            Long trainingAssignmentId,
            Long childId,
            Long counselorId,
            String executionMode,
            String status,
            LocalDateTime dueAt,
            LocalDateTime createdAt,
            List<TrainingAssignmentItemResponse> items
    ) {
    }

    public record TrainingAssignmentItemResponse(
            Long assignmentItemId,
            Long domainId,
            Long gameId,
            Integer difficultyLevelSnapshot,
            Integer problemCountSnapshot,
            Integer timeLimitSecondsOverride,
            Object generatedPayload,
            LocalDateTime createdAt
    ) {
    }

    public record TrainingAssignmentListResponse(
            List<TrainingAssignmentSummaryResponse> content,
            PageResponse page
    ) {
    }

    public record DeleteTrainingAssignmentResponse(
            Long trainingAssignmentId,
            Boolean deleted
    ) {
    }

    public record TrainingAssignmentSummaryResponse(
            Long trainingAssignmentId,
            Long childId,
            Long counselorId,
            String executionMode,
            String status,
            LocalDateTime dueAt,
            LocalDateTime createdAt,
            Integer itemCount
    ) {
    }

    public record PageResponse(
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
    }
}
