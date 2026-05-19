package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

public final class CounselorChildDtos {

    private CounselorChildDtos() {
    }

    public record CreateChildRequest(
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone,
            String memo
    ) {
    }

    public record UpdateChildRequest(
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone,
            String memo
    ) {
    }

    public record ChildDetailResponse(
            Long childId,
            Long counselorId,
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone,
            String memo,
            String primarySerialCode,
            LocalDateTime createdAt,
            String status,
            Integer age
    ) {
    }

    public record ChildSummaryResponse(
            Long childId,
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            LocalDateTime createdAt,
            String status,
            Integer age
    ) {
    }

    public record ChildListResponse(
            List<ChildSummaryResponse> content,
            PageResponse page
    ) {
    }

    public record ChildGameStagesResponse(
            Long childId,
            List<DomainGameStageResponse> domains
    ) {
    }

    public record DomainGameStageResponse(
            Long domainId,
            String domainName,
            List<GameStageResponse> games
    ) {
    }

    public record GameStageResponse(
            Long gameId,
            String gameName,
            Integer difficultyLevel,
            Integer maxDifficultyLevel
    ) {
    }

    public record PageResponse(
            int page,
            int size,
            long totalElements,
            int totalPages
    ) {
    }

    public record TemporarySerialResponse(
            Long tempSerialId,
            Long childId,
            Long issuedByCounselorId,
            String tempSerialCode,
            Integer validDays,
            String status,
            LocalDateTime expiresAt,
            LocalDateTime revokedAt,
            LocalDateTime createdAt
    ) {
    }

    public record DeleteTemporarySerialResponse(
            Long tempSerialId,
            Long childId,
            LocalDateTime revokedAt
    ) {
    }

    public record IssueTemporarySerialRequest(
            Integer validDays
    ) {
    }
}
