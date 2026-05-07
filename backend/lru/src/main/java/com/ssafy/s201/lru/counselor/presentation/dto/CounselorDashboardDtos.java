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
            Long trainingSessionId,
            LocalDateTime endedAt,
            LocalDateTime createdAt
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

}
