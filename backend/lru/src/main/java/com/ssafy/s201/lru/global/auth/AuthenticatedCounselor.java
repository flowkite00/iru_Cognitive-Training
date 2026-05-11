package com.ssafy.s201.lru.global.auth;

public record AuthenticatedCounselor(
        Long counselorId,
        String email
) {
}
