package com.ssafy.s201.lru.counselor.application;

import java.time.LocalDate;
import org.springframework.stereotype.Component;

@Component
public class AssistantIntentClassifier {

    public AssistantContextType classify(String question, LocalDate requestedDate) {
        String normalized = normalize(question);

        if (containsAny(normalized, "틀렸", "틀린", "오답", "문제")) {
            return AssistantContextType.WRONG_PROBLEMS;
        }
        if (containsAny(normalized, "레벨", "난이도", "추천", "배정")) {
            return AssistantContextType.LEVEL_RECOMMENDATION;
        }
        if (containsAny(normalized, "처음", "첫 ", "첫회", "첫 회", "성장")) {
            return AssistantContextType.GROWTH_COMPARISON;
        }
        if (containsAny(normalized, "3개월", "세개월", "세 달", "석 달", "추세", "트렌드", "한 달", "1개월", "한달")) {
            return AssistantContextType.PERIOD_TREND;
        }
        if (requestedDate != null) {
            return AssistantContextType.DATE_SUMMARY;
        }
        return AssistantContextType.RECENT_SUMMARY;
    }

    private String normalize(String value) {
        return value == null ? "" : value.trim().toLowerCase();
    }

    private boolean containsAny(String value, String... needles) {
        for (String needle : needles) {
            if (value.contains(needle)) {
                return true;
            }
        }
        return false;
    }
}
