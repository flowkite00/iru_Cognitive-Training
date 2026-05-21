package com.ssafy.s201.lru.app.exception;

public enum AppErrorCode {
    CHILD_NOT_FOUND("CHILD_NOT_FOUND", ""),
    INVALID_SERIAL_CODE("INVALID_SERIAL_CODE", ""),
    EXPIRED_TEMP_SERIAL("EXPIRED_TEMP_SERIAL", ""),
    NO_ACTIVE_TRAINING_ASSIGNMENT("NO_ACTIVE_TRAINING_ASSIGNMENT", ""),
    TRAINING_ASSIGNMENT_EXPIRED("TRAINING_ASSIGNMENT_EXPIRED", ""),
    TRAINING_SESSION_ALREADY_EXISTS("TRAINING_SESSION_ALREADY_EXISTS", ""),
    TRAINING_SESSION_NOT_FOUND("TRAINING_SESSION_NOT_FOUND", ""),
    TRAINING_SESSION_RESUME_REQUIRED("TRAINING_SESSION_RESUME_REQUIRED", ""),
    GAME_OUT_OF_ORDER("GAME_OUT_OF_ORDER", ""),
    GAME_ALREADY_SUBMITTED("GAME_ALREADY_SUBMITTED", ""),
    INVALID_GAME_RESULT_PAYLOAD("INVALID_GAME_RESULT_PAYLOAD", ""),
    APP_ACCESS_TOKEN_EXPIRED("APP_ACCESS_TOKEN_EXPIRED", "");

    private final String code;
    private final String message;

    AppErrorCode(String code, String message) {
        this.code = code;
        this.message = message;
    }

    public String code() {
        return code;
    }

    public String message() {
        return message;
    }
}
