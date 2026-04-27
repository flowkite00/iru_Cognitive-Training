package com.ssafy.s201.lru.v1_0_0.presentation.dto;

public record V1StartChildSessionResponse(
        String status,
        Long childId,
        Integer age
) {
}
