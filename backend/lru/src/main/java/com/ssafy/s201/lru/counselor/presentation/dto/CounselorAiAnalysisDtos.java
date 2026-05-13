package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class CounselorAiAnalysisDtos {

    private CounselorAiAnalysisDtos() {
    }

    public record AiAnalysisDashboardResponse(
            Long childId,
            Long trainingSessionId,
            String status,
            SessionSummaryResponse session,
            AiSessionReportResponse report,
            AttentionQualityResponse attentionQuality,
            TrainingRecommendationResponse trainingRecommendation
    ) {
    }

    public record SessionSummaryResponse(
            Long trainingSessionId,
            Long childId,
            String childName,
            Integer childAge,
            LocalDateTime measuredAt,
            String status
    ) {
    }

    public record AiSessionReportResponse(
            String overallSummary,
            List<AiReportItemResponse> strengths,
            List<AiReportItemResponse> repeatedMistakes,
            List<AiReportItemResponse> nextSessionSuggestion,
            List<AiReportItemResponse> cautions,
            List<String> facts,
            String source,
            List<GameAnalysisResponse> gameAnalyses
    ) {
    }

    public record AiReportItemResponse(
            String title,
            String detail,
            String evidence
    ) {
    }

    public record GameAnalysisResponse(
            Long sessionGameId,
            Long domainId,
            String domainName,
            Long gameId,
            String gameName,
            Integer difficultyLevel,
            Integer problemCount,
            Integer correctCount,
            Integer wrongCount,
            Double accuracyPercent,
            Double avgDurationMs,
            Integer answerChangeCount,
            Integer tooFastWrongCount,
            Double avgFocusScore,
            Double focusedRatio,
            Double awayRatio,
            Double drowsyRatio,
            String observation,
            String concern,
            String recommendation,
            String evidence
    ) {
    }

    public record AttentionQualityResponse(
            Long trainingSessionId,
            Integer qualityScore,
            String qualityLevel,
            List<QualityBadgeResponse> badges,
            Boolean shouldExcludeFromTrend,
            String interpretation
    ) {
    }

    public record QualityBadgeResponse(
            String type,
            String label,
            String severity,
            String evidence
    ) {
    }

    public record TrainingRecommendationResponse(
            Long childId,
            List<TrainingRecommendationItemResponse> recommendations,
            List<String> globalReasons
    ) {
    }

    public record TrainingRecommendationItemResponse(
            Long domainId,
            String domainName,
            Long gameId,
            String gameName,
            Integer recommendedDifficulty,
            Integer problemCount,
            String confidence,
            String reason,
            List<String> evidence
    ) {
    }
}
