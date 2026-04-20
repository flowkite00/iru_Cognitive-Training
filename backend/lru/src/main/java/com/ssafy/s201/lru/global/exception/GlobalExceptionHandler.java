package com.ssafy.s201.lru.global.exception;

import com.ssafy.s201.lru.global.response.ApiError;
import com.ssafy.s201.lru.global.response.ApiErrorResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiErrorResponse> handleBusinessException(BusinessException exception) {
        ApiError error = ApiError.of(
                exception.getCode(),
                exception.getMessage(),
                exception.getDetails()
        );

        return ResponseEntity
                .status(exception.getStatus())
                .body(ApiErrorResponse.of(error));
    }

    @ExceptionHandler(Exception.class)
    public ResponseEntity<ApiErrorResponse> handleException(Exception exception) {
        ApiError error = ApiError.of("", "", null);
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiErrorResponse.of(error));
    }
}
