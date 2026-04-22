package com.ssafy.s201.lru.app.dto;

public record StarInfo(
        int index,
        int assetId,
        boolean target,
        double displayTimeSeconds
) {
}
