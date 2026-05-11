package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.ActiveGameRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationResponse;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;

@Service
public class TrainingRecommendationService {

    public TrainingRecommendationResponse recommend(
            Long childId,
            List<GameMetricRecord> recentMetrics,
            List<ActiveGameRecord> activeGames,
            AttentionQualityResponse attentionQuality
    ) {
        Map<Long, List<ActiveGameRecord>> gamesByDomain = new LinkedHashMap<>();
        for (ActiveGameRecord game : activeGames) {
            if (game.domainId() != null) {
                gamesByDomain.computeIfAbsent(game.domainId(), ignored -> new java.util.ArrayList<>()).add(game);
            }
        }

        List<TrainingRecommendationItemResponse> recommendations = gamesByDomain.entrySet().stream()
                .limit(4)
                .map(entry -> recommendForDomain(entry.getKey(), entry.getValue(), recentMetrics, attentionQuality))
                .toList();

        List<String> globalReasons = List.of(
                "최근 완료 회차의 정답률, 반응시간, 빠른 오답 수를 기반으로 추천했습니다.",
                "주의집중 측정 신뢰도가 낮은 경우 난이도 상향을 보수적으로 제한했습니다.",
                "AI 추천은 상담사가 수정한 뒤 저장하는 보조 의사결정 정보입니다."
        );

        return new TrainingRecommendationResponse(childId, recommendations, globalReasons);
    }

    private TrainingRecommendationItemResponse recommendForDomain(
            Long domainId,
            List<ActiveGameRecord> activeGames,
            List<GameMetricRecord> recentMetrics,
            AttentionQualityResponse attentionQuality
    ) {
        Optional<GameMetricRecord> weakestMetric = recentMetrics.stream()
                .filter(metric -> domainId.equals(metric.domainId()))
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy));

        ActiveGameRecord selectedGame = weakestMetric
                .flatMap(metric -> activeGames.stream()
                        .filter(game -> game.gameId() != null && game.gameId().equals(metric.gameId()))
                        .findFirst())
                .orElse(activeGames.get(0));

        Double accuracy = weakestMetric.map(GameMetricRecord::accuracy).orElse(null);
        int recommendedDifficulty = recommendedDifficulty(
                accuracy,
                selectedGame.maxDifficultyLevel(),
                attentionQuality
        );
        int problemCount = recommendedProblemCount(accuracy, attentionQuality);
        String confidence = accuracy == null ? "low" : "low_confidence".equals(attentionQuality.qualityLevel()) ? "medium" : "high";

        List<String> evidence = weakestMetric
                .map(metric -> List.of(
                        "최근 " + safeName(metric.gameName(), "게임") + " 정답률 " + percent(metric.accuracy()),
                        "평균 반응시간 " + rounded(metric.avgDurationMs()) + "ms",
                        "빠른 오답 " + safeInt(metric.tooFastWrongCount()) + "건"
                ))
                .orElse(List.of(
                        "해당 영역의 최근 완료 결과가 부족합니다.",
                        "활성화된 첫 번째 게임을 기본 추천으로 사용했습니다."
                ));

        String reason = reasonText(accuracy, attentionQuality);

        return new TrainingRecommendationItemResponse(
                selectedGame.domainId(),
                safeName(selectedGame.domainName(), "미분류 영역"),
                selectedGame.gameId(),
                safeName(selectedGame.gameName(), "미분류 게임"),
                recommendedDifficulty,
                problemCount,
                confidence,
                reason,
                evidence
        );
    }

    private int recommendedDifficulty(
            Double accuracy,
            Integer maxDifficultyLevel,
            AttentionQualityResponse attentionQuality
    ) {
        int maxLevel = maxDifficultyLevel == null || maxDifficultyLevel <= 0 ? 5 : maxDifficultyLevel;
        int baseLevel;
        if (accuracy == null) {
            baseLevel = Math.min(2, maxLevel);
        } else if (accuracy >= 85.0 && !"low_confidence".equals(attentionQuality.qualityLevel())) {
            baseLevel = 4;
        } else if (accuracy < 65.0) {
            baseLevel = 2;
        } else {
            baseLevel = 3;
        }
        return Math.max(1, Math.min(maxLevel, baseLevel));
    }

    private int recommendedProblemCount(Double accuracy, AttentionQualityResponse attentionQuality) {
        if ("low_confidence".equals(attentionQuality.qualityLevel())) {
            return 6;
        }
        if (accuracy != null && accuracy >= 85.0) {
            return 10;
        }
        return 8;
    }

    private String reasonText(Double accuracy, AttentionQualityResponse attentionQuality) {
        if ("low_confidence".equals(attentionQuality.qualityLevel())) {
            return "측정 신뢰도가 낮아 난이도 상향보다 안정적인 반복 훈련을 우선 추천합니다.";
        }
        if (accuracy == null) {
            return "최근 결과가 부족해 기본 난이도로 시작하고 다음 회차 결과를 확인하는 것이 좋습니다.";
        }
        if (accuracy >= 85.0) {
            return "최근 정답률이 높아 한 단계 높은 난이도 또는 더 많은 문항을 시도할 수 있습니다.";
        }
        if (accuracy < 65.0) {
            return "정확도 안정화가 우선이므로 난이도를 낮추거나 같은 유형을 반복하는 방향을 추천합니다.";
        }
        return "현재 난이도에서 정확도와 반응 시간을 안정화한 뒤 다음 상향 여부를 판단하는 것이 좋습니다.";
    }

    private int safeInt(Integer value) {
        return value == null ? 0 : value;
    }

    private String safeName(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value;
    }

    private String percent(Double value) {
        return value == null ? "N/A" : rounded(value) + "%";
    }

    private String rounded(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : String.format("%.1f", value);
    }
}
