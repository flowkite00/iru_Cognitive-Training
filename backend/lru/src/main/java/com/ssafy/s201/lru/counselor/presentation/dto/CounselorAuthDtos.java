package com.ssafy.s201.lru.counselor.presentation.dto;

import java.time.LocalDateTime;

public final class CounselorAuthDtos {

    private CounselorAuthDtos() {
    }

    public record SignUpRequest(
            String email,
            String password
    ) {
    }

    public record SignUpResponse(
            Long counselorId,
            String email,
            LocalDateTime createdAt
    ) {
    }

    public record LoginRequest(
            String email,
            String password
    ) {
    }

    public record LoginResponse(
            String accessToken,
            String tokenType,
            CounselorSummary counselor
    ) {
    }

    public record CounselorSummary(
            Long counselorId,
            String email,
            LocalDateTime createdAt
    ) {
    }

    public record CheckEmailResponse(
            Boolean available
    ) {
    }
}
