package com.ssafy.s201.lru.counselor.application;

import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.stereotype.Component;

@Component
@ConfigurationProperties(prefix = "ai.llm.assistant.context")
public class AiAssistantContextProperties {

    private int maxQuestionLength = 500;
    private int periodSessionLimit = 4;
    private int evidenceLimit = 5;
    private int textFieldLimit = 200;
    private int choiceLimit = 4;
    private int wrongProblemLimit = 5;
    private int gameMetricLimit = 8;

    public int maxQuestionLength() {
        return Math.max(1, maxQuestionLength);
    }

    public void setMaxQuestionLength(int maxQuestionLength) {
        this.maxQuestionLength = maxQuestionLength;
    }

    public int periodSessionLimit() {
        return Math.max(1, periodSessionLimit);
    }

    public void setPeriodSessionLimit(int periodSessionLimit) {
        this.periodSessionLimit = periodSessionLimit;
    }

    public int evidenceLimit() {
        return Math.max(1, evidenceLimit);
    }

    public void setEvidenceLimit(int evidenceLimit) {
        this.evidenceLimit = evidenceLimit;
    }

    public int textFieldLimit() {
        return Math.max(20, textFieldLimit);
    }

    public void setTextFieldLimit(int textFieldLimit) {
        this.textFieldLimit = textFieldLimit;
    }

    public int choiceLimit() {
        return Math.max(1, choiceLimit);
    }

    public void setChoiceLimit(int choiceLimit) {
        this.choiceLimit = choiceLimit;
    }

    public int wrongProblemLimit() {
        return Math.max(1, wrongProblemLimit);
    }

    public void setWrongProblemLimit(int wrongProblemLimit) {
        this.wrongProblemLimit = wrongProblemLimit;
    }

    public int gameMetricLimit() {
        return Math.max(1, gameMetricLimit);
    }

    public void setGameMetricLimit(int gameMetricLimit) {
        this.gameMetricLimit = gameMetricLimit;
    }
}
