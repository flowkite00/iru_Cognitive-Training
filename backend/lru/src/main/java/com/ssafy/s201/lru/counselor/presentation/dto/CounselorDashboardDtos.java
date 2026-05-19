package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class CounselorDashboardDtos {

    private CounselorDashboardDtos() {
    }

    public record DashboardResponse(
            Long childId,
            String childName,
            PentagonScoreResponse latestPentagon
    ) {
    }

    public record PentagonScoreResponse(
            Double focusScore,
            Double attentionScore,
            Double memoryScore,
            Double languageScore,
            Double problemSolvingScore,
            LocalDateTime measuredAt
    ) {
    }

    public record TrainingSessionCalendarResponse(
            Long childId,
            Integer year,
            Integer month,
            List<TrainingSessionCalendarItemResponse> sessions
    ) {
    }

    public record TrainingSessionCalendarItemResponse(
            String calendarStatus,
            Long trainingAssignmentId,
            Long trainingSessionId,
            String executionMode,
            String sessionStatus,
            String assignmentStatus,
            LocalDateTime dueAt,
            LocalDateTime startedAt,
            LocalDateTime endedAt,
            LocalDateTime createdAt
    ) {
    }

    public record TrainingSessionHistoryResponse(
            List<TrainingSessionHistoryItemResponse> content,
            PageResponse page
    ) {
    }

    public record TrainingSessionHistoryItemResponse(
            String calendarStatus,
            Long trainingAssignmentId,
            Long trainingSessionId,
            String executionMode,
            String sessionStatus,
            String assignmentStatus,
            LocalDateTime dueAt,
            LocalDateTime startedAt,
            LocalDateTime endedAt,
            LocalDateTime createdAt,
            List<TrainingSessionHistoryAssignmentItemResponse> assignmentItems
    ) {
    }

    public record TrainingSessionHistoryAssignmentItemResponse(
            Long assignmentItemId,
            Long domainId,
            Long gameId,
            String gameName,
            Integer difficultyLevelSnapshot
    ) {
    }

    public record PageResponse(
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
    }

    public record TrainingSessionProblemGraphResponse(
            Long trainingSessionId,
            Long domainId,
            Long gameId,
            Integer mode,
            LocalDateTime startedAt,
            LocalDateTime endedAt,
            List<TrainingSessionProblemGraphGameResponse> games
    ) {
    }

    public record TrainingSessionProblemGraphGameResponse(
            Long sessionGameId,
            Long domainId,
            Long gameId,
            String gameName,
            List<TrainingSessionProblemGraphPointResponse> points
    ) {
    }

    public record TrainingSessionProblemGraphPointResponse(
            Long problemResultId,
            Long problemId,
            Integer orderNo,
            LocalDateTime startedAt,
            LocalDateTime submittedAt,
            Integer durationMs,
            Boolean isCorrect,
            Double score,
            Integer overlapWindowCount,
            Object presentedPayload,
            Object resultPayload
    ) {
    }

    public record TrainingSessionProblemResultsResponse(
            Long trainingSessionId,
            LocalDateTime startedAt,
            LocalDateTime endedAt,
            List<TrainingSessionProblemResultRowResponse> rows
    ) {
    }

    public record TrainingSessionProblemResultRowResponse(
            Integer orderNo,
            Long domainId,
            String gameName,
            String problemText,
            Object problemAssets,
            String choicesText,
            Object choiceAssets,
            String selectedAnswer,
            String correctAnswer,
            String result,
            String attentionScore,
            String reactionMs,
            Object metrics
    ) {
    }

    public record DomainGamesResponse(
            Long domainId,
            List<DomainGameResponse> games
    ) {
    }

    public record DomainGameResponse(
            Long gameId,
            Long domainId,
            String gameCode,
            String gameName
    ) {
    }

    public record DomainGameStatisticsResponse(
            Long childId,
            Long domainId,
            Long gameId,
            String gameName,
            List<DomainGameResponse> games,
            DomainGameStatisticsSummaryResponse summary,
            List<DomainGameDifficultyBoundaryResponse> difficultyBoundaries,
            List<DomainGameStatisticsRoundResponse> rounds
    ) {
    }

    public record DomainGameStatisticsSummaryResponse(
            Double latestAccuracyPercent,
            Double latestAvgFocusScore,
            Double latestAvgReactionMs,
            Integer cumulativeRoundCount,
            Integer fast200MsCount,
            Integer awayCount,
            Integer focusLapseCount,
            Double averageAccuracyPercent,
            Double averageFocusScore,
            Double averageReactionMs
    ) {
    }

    public record DomainGameStatisticsRoundResponse(
            Integer roundNo,
            Long trainingSessionId,
            Long sessionGameId,
            LocalDateTime measuredAt,
            Double accuracyPercent,
            Double avgFocusScore,
            Double avgReactionMs,
            String difficultyLabel,
            Integer fast200MsCount,
            Integer awayCount,
            Integer focusLapseCount
    ) {
    }

    public record DomainGameDifficultyBoundaryResponse(
            Integer difficultyLevel,
            Integer startedRoundNo,
            String label,
            Long startedTrainingSessionId,
            LocalDateTime startedAt
    ) {
    }

}
