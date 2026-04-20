package com.ssafy.s201.lru.global.exception;

import java.util.List;
import org.springframework.http.HttpStatus;

public class BusinessException extends RuntimeException {

    private final String code;
    private final String message;
    private final List<Object> details;
    private final HttpStatus status;

    public BusinessException(HttpStatus status, String code, String message, List<Object> details) {
        super(message);
        this.status = status;
        this.code = code;
        this.message = message;
        this.details = details == null ? List.of() : List.copyOf(details);
    }

    public HttpStatus getStatus() {
        return status;
    }

    public String getCode() {
        return code;
    }

    @Override
    public String getMessage() {
        return message;
    }

    public List<Object> getDetails() {
        return details;
    }
}
