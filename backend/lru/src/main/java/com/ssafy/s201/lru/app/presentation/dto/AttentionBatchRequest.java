package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;
import java.util.Map;

public record AttentionBatchRequest(
        List<Map<String, Object>> samples,
        List<Map<String, Object>> windows,
        List<Map<String, Object>> summaries
) {
}
