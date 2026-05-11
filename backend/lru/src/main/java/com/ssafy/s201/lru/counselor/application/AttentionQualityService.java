package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.QualityBadgeResponse;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class AttentionQualityService {

    public AttentionQualityResponse evaluate(
            Long trainingSessionId,
            Optional<AttentionSummaryRecord> summary,
            Optional<AttentionWindowQualityRecord> windowQuality
    ) {
        int score = 100;
        List<QualityBadgeResponse> badges = new ArrayList<>();

        if (summary.isEmpty() && windowQuality.isEmpty()) {
            badges.add(new QualityBadgeResponse(
                    "no_attention_data",
                    "주의집중 데이터 없음",
                    "high",
                    "해당 회차에 저장된 attention 요약 또는 window 데이터가 없습니다."
            ));
            score = 55;
        }

        if (summary.isPresent()) {
            AttentionSummaryRecord item = summary.get();
            double awayRatio = value(item.awayRatio());
            double drowsyRatio = value(item.drowsyRatio());
            double focusedRatio = value(item.focusedRatio());
            double facePresentScore = value(item.avgFacePresentScore());

            if (awayRatio >= 0.20) {
                score -= 25;
                badges.add(new QualityBadgeResponse(
                        "high_away_ratio",
                        "카메라 이탈 많음",
                        "high",
                        "away ratio " + percent(awayRatio)
                ));
            } else if (awayRatio >= 0.12) {
                score -= 15;
                badges.add(new QualityBadgeResponse(
                        "moderate_away_ratio",
                        "카메라 이탈 일부",
                        "medium",
                        "away ratio " + percent(awayRatio)
                ));
            }

            if (drowsyRatio >= 0.15) {
                score -= 15;
                badges.add(new QualityBadgeResponse(
                        "drowsy_pattern",
                        "졸림 추정 구간",
                        "medium",
                        "drowsy ratio " + percent(drowsyRatio)
                ));
            }

            if (focusedRatio > 0 && focusedRatio < 0.50) {
                score -= 10;
                badges.add(new QualityBadgeResponse(
                        "low_focused_ratio",
                        "집중 안정성 낮음",
                        "medium",
                        "focused ratio " + percent(focusedRatio)
                ));
            }

            if (facePresentScore > 0 && facePresentScore < 70.0) {
                score -= 18;
                badges.add(new QualityBadgeResponse(
                        "low_face_detection",
                        "얼굴 인식 불안정",
                        "medium",
                        "face present score " + rounded(facePresentScore)
                ));
            }
        }

        if (windowQuality.isPresent()) {
            AttentionWindowQualityRecord item = windowQuality.get();
            double inputQualityScore = value(item.avgInputQualityScore());
            int sampleCount = item.sampleCount() == null ? 0 : item.sampleCount();

            if (sampleCount > 0 && sampleCount < 30) {
                score -= 20;
                badges.add(new QualityBadgeResponse(
                        "low_sample_count",
                        "표본 수 부족",
                        "high",
                        "sample count " + sampleCount
                ));
            }

            if (inputQualityScore > 0 && inputQualityScore < 60.0) {
                score -= 15;
                badges.add(new QualityBadgeResponse(
                        "low_input_quality",
                        "영상 품질 낮음",
                        "medium",
                        "input quality score " + rounded(inputQualityScore)
                ));
            }
        }

        int qualityScore = clamp(score);
        String qualityLevel = qualityLevel(qualityScore);
        boolean shouldExcludeFromTrend = qualityScore < 60;

        return new AttentionQualityResponse(
                trainingSessionId,
                qualityScore,
                qualityLevel,
                List.copyOf(badges),
                shouldExcludeFromTrend,
                interpretation(qualityLevel, badges)
        );
    }

    private double value(Double value) {
        return value == null || !Double.isFinite(value) ? 0.0 : value;
    }

    private int clamp(int value) {
        return Math.max(0, Math.min(100, value));
    }

    private String qualityLevel(int score) {
        if (score >= 85) {
            return "reliable";
        }
        if (score >= 65) {
            return "caution";
        }
        return "low_confidence";
    }

    private String interpretation(String qualityLevel, List<QualityBadgeResponse> badges) {
        if ("reliable".equals(qualityLevel)) {
            return "이번 회차의 주의집중 데이터는 비교적 안정적으로 해석할 수 있습니다.";
        }
        if ("caution".equals(qualityLevel)) {
            return "일부 측정 조건이 불안정해 주의집중 지표는 보수적으로 해석하는 것이 좋습니다.";
        }
        if (badges.stream().anyMatch(badge -> "no_attention_data".equals(badge.type()))) {
            return "주의집중 데이터가 부족해 해당 회차의 집중 지표는 리포트 근거에서 제외하는 것이 좋습니다.";
        }
        return "측정 신뢰도가 낮아 해당 회차의 주의집중 지표는 누적 추세 해석에서 제외하는 것이 좋습니다.";
    }

    private String percent(double ratio) {
        return rounded(ratio * 100.0) + "%";
    }

    private String rounded(double value) {
        return String.format("%.1f", value);
    }
}
