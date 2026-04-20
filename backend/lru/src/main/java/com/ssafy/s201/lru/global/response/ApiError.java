package com.ssafy.s201.lru.global.response;

import java.util.List;

public record ApiError(String code, String message, List<Object> details) {

    public static ApiError empty() {
        return new ApiError("", "", List.of());
    }

    public static ApiError of(String code, String message, List<Object> details) {
        return new ApiError(code, message, details == null ? List.of() : List.copyOf(details));
    }
}
