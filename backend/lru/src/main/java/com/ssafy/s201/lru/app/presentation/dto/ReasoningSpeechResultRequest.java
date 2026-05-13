package com.ssafy.s201.lru.app.presentation.dto;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

public record ReasoningSpeechResultRequest(
        String sessionId,
        List<ReasoningSpeechTrialResult> results
) {

    public record ReasoningSpeechTrialResult(
            Integer orderNo,
            Long problemId,
            String questionId,
            String selectedOptionId,
            Integer selectedIndex,
            String selectedAnswer,
            Boolean isCorrect,
            LocalDateTime startedAt,
            LocalDateTime submittedAt,
            Integer durationMs,
            Integer responseTimeMs,
            Integer answerChangeCount,
            String resultType,
            String presentedPayload,
            Object resultPayload
    ) {
        public String resolvedQuestionId() {
            if (questionId != null && !questionId.isBlank()) {
                return questionId;
            }
            Object value = payloadValue("questionId");
            return value == null ? null : String.valueOf(value);
        }

        public String resolvedSelectedOptionId() {
            if (selectedOptionId != null && !selectedOptionId.isBlank()) {
                return selectedOptionId;
            }
            Object value = payloadValue("selectedOptionId");
            return value == null ? null : String.valueOf(value);
        }

        public String resolvedSttText() {
            Object value = payloadValue("sttText");
            return value == null ? null : String.valueOf(value);
        }

        public Integer resolvedTrialIndex() {
            Object value = payloadValue("trialIndex");
            if (value instanceof Number number) {
                return number.intValue();
            }
            if (value instanceof String string && !string.isBlank()) {
                try {
                    return Integer.parseInt(string);
                } catch (NumberFormatException ignored) {
                    return null;
                }
            }
            return null;
        }

        public Integer resolvedDurationMs() {
            return durationMs != null ? durationMs : responseTimeMs;
        }

        @SuppressWarnings("unchecked")
        private Object payloadValue(String key) {
            if (!(resultPayload instanceof Map<?, ?> payloadMap)) {
                return null;
            }
            return ((Map<String, Object>) payloadMap).get(key);
        }
    }
}
