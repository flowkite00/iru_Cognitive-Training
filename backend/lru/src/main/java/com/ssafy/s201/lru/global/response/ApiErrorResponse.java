package com.ssafy.s201.lru.global.response;

public record ApiErrorResponse(boolean success, ApiError error) {

    public static ApiErrorResponse of(ApiError error) {
        return new ApiErrorResponse(false, error);
    }
}
