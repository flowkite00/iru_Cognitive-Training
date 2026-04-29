package com.ssafy.s201.lru.global.exception;

import com.ssafy.s201.lru.global.response.ApiError;
import com.ssafy.s201.lru.global.response.ApiErrorResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

@RestControllerAdvice
public class GlobalExceptionHandler {

    private static final Logger log = LoggerFactory.getLogger(GlobalExceptionHandler.class);

    @ExceptionHandler(BusinessException.class)
    public ResponseEntity<ApiErrorResponse> handleBusinessException(
            BusinessException exception,
            HttpServletRequest request
    ) {
        logBusinessException(exception, request);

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
    public ResponseEntity<ApiErrorResponse> handleException(
            Exception exception,
            HttpServletRequest request
    ) {
        log.error(
                "Unhandled exception: method={}, uri={}",
                request.getMethod(),
                request.getRequestURI(),
                exception
        );

        ApiError error = ApiError.of("", "", null);
        return ResponseEntity
                .status(HttpStatus.INTERNAL_SERVER_ERROR)
                .body(ApiErrorResponse.of(error));
    }

    private void logBusinessException(BusinessException exception, HttpServletRequest request) {
        if (exception.getStatus().is5xxServerError()) {
            log.error(
                    "Business exception: method={}, uri={}, status={}, code={}, message={}, details={}",
                    request.getMethod(),
                    request.getRequestURI(),
                    exception.getStatus().value(),
                    exception.getCode(),
                    exception.getMessage(),
                    exception.getDetails(),
                    exception
            );
            return;
        }

        log.warn(
                "Business exception: method={}, uri={}, status={}, code={}, message={}, details={}",
                request.getMethod(),
                request.getRequestURI(),
                exception.getStatus().value(),
                exception.getCode(),
                exception.getMessage(),
                exception.getDetails()
        );
    }
}
