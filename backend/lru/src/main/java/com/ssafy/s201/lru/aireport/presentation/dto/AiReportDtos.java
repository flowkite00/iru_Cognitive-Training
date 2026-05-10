package com.ssafy.s201.lru.aireport.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;

public final class AiReportDtos {

    private AiReportDtos() {
    }

    public record AiReportResponse(
            Long trainingSessionId,
            String status,
            String reportVersion,
            String promptVersion,
            String modelProvider,
            String modelName,
            LocalDateTime createdAt,
            AiReportBodyResponse report,
            List<AiDomainReportResponse> domainReports
    ) {
    }

    public record AiReportBodyResponse(
            String overallSummary,
            List<String> overallStrengths,
            List<String> overallWeaknesses,
            String counselorRecommendation
    ) {
    }

    public record AiDomainReportResponse(
            String domainCode,
            String domainName,
            String domainSummary,
            List<String> strengthPoints,
            List<String> weaknessPoints,
            List<String> observedPatterns,
            String recommendation
    ) {
    }

    public record AiReportStatusResponse(
            Long trainingSessionId,
            String status,
            String errorMessage
    ) {
    }
}
