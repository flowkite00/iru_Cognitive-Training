package com.ssafy.s201.lru.global.response;

public record ApiSuccessResponse<T>(boolean success, T data, ApiMeta meta) {

    public static <T> ApiSuccessResponse<T> of(T data, String requestId) {
        return new ApiSuccessResponse<>(true, data, new ApiMeta(requestId));
    }
}
