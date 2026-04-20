package com.ssafy.s201.lru.app.dto;

public record NBackProblem(
        int order,
        int assetId,
        int backLevel,
        boolean target
) {
}
