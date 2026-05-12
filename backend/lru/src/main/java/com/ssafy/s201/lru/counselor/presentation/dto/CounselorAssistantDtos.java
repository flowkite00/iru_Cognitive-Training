package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CounselorAssistantDtos {

    private CounselorAssistantDtos() {
    }

    public record AssistantQueryRequest(
            Long childId,
            String childName,
            LocalDate date,
            String contextType,
            LocalDate fromDate,
            LocalDate toDate,
            String question
    ) {
    }

    public record AssistantQueryResponse(
            String answer,
            List<AssistantEvidenceResponse> evidence,
            List<AssistantSessionResponse> sessions,
            String contextType,
            LocalDate fromDate,
            LocalDate toDate,
            String source
    ) {
    }

    public record AssistantEvidenceResponse(
            String label,
            String value,
            Long trainingSessionId,
            LocalDateTime measuredAt
    ) {
    }

    public record AssistantSessionResponse(
            Long trainingSessionId,
            Long childId,
            String childName,
            LocalDateTime measuredAt,
            String status
    ) {
    }
}
