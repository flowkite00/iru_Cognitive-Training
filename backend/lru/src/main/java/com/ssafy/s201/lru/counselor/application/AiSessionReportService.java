package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiLlmReportClient;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiReportItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiSessionReportResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.GameAnalysisResponse;
import java.util.Comparator;
import java.util.List;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;

@Service
public class AiSessionReportService {

    private static final Pattern PERCENT_PATTERN = Pattern.compile("(\\d+(?:\\.\\d+)?)%");

    private final AiLlmReportClient llmReportClient;

    public AiSessionReportService(AiLlmReportClient llmReportClient) {
        this.llmReportClient = llmReportClient;
    }

    public AiSessionReportResponse createReport(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        Optional<AiSessionReportResponse> liveReport = createLiveReport(
                session,
                gameMetrics,
                attentionSummary,
                attentionQuality
        );
        if (liveReport.isPresent()) {
            return liveReport.get();
        }

        List<String> facts = buildFacts(gameMetrics, attentionSummary, attentionQuality);
        List<GameAnalysisResponse> gameAnalyses = gameAnalyses(gameMetrics);

        GameMetricRecord strongest = strongestMetric(gameMetrics).orElse(null);
        GameMetricRecord weakest = weakestMetric(gameMetrics).orElse(null);
        GameMetricRecord impulseRisk = gameMetrics.stream()
                .filter(metric -> safeInt(metric.tooFastWrongCount()) > 0)
                .max(Comparator.comparingInt(metric -> safeInt(metric.tooFastWrongCount())))
                .orElse(null);

        String childName = hasText(session.childName()) ? session.childName() : "아동";
        String overallSummary = createOverallSummary(childName, strongest, weakest, attentionQuality);

        List<AiReportItemResponse> gameSummaries = gameSummaryItems(gameMetrics);
        List<AiReportItemResponse> strengths = gameSummaries.isEmpty()
                ? List.of(emptyItem("게임 요약 데이터 부족", "아직 게임별 수행을 요약할 만큼의 결과가 충분하지 않습니다."))
                : gameSummaries;
        strengths = strengthItems(gameMetrics);
        if (strengths.isEmpty()) {
            strengths = strongest == null
                    ? List.of(emptyItem(
                            "확인된 강점 부족",
                            "이번 회차만으로 뚜렷한 강점을 판단하기에는 데이터가 부족합니다. 다음 회차 결과와 함께 다시 확인하는 것이 좋습니다."
                    ))
                    : List.of(new AiReportItemResponse(
                            "상대적으로 안정적인 영역: " + label(strongest.domainName(), strongest.gameName()),
                            "이번 회차에서 가장 안정적인 수행을 보인 영역입니다. 다만 강점으로 확정하기보다는 다음 회차에서도 같은 흐름이 유지되는지 확인하는 것이 좋습니다.",
                            gameSummaryEvidence(strongest)
                    ));
        }

        List<AiReportItemResponse> repeatedMistakes = impulseRisk != null
                ? List.of(new AiReportItemResponse(
                        "빠른 반응 후 오답",
                        "충분히 확인하기 전에 반응한 문항이 있어 억제 반응 훈련을 유지하는 것이 좋습니다.",
                        label(impulseRisk.domainName(), impulseRisk.gameName())
                                + " 200ms 이하 오답 " + safeInt(impulseRisk.tooFastWrongCount()) + "건"
                ))
                : weakest == null
                        ? List.of(emptyItem("오답 패턴 데이터 부족", "반복 오답 패턴을 판단할 결과가 충분하지 않습니다."))
                        : List.of(new AiReportItemResponse(
                                "보강 필요 영역: " + label(weakest.domainName(), weakest.gameName()),
                                "최근 결과 기준으로 정확도 또는 반응 안정성을 함께 확인해야 합니다.",
                                "정답률 " + percent(weakest.accuracy())
                        ));

        List<AiReportItemResponse> suggestions = weakest == null
                ? List.of(emptyItem("다음 회차 제안", "다음 회차 결과가 쌓이면 영역별 추천을 더 구체화할 수 있습니다."))
                : List.of(new AiReportItemResponse(
                        "다음 회차는 " + safeName(weakest.domainName(), "취약 영역") + " 유지",
                        "난이도를 급격히 올리기보다 같은 난이도에서 정확도와 반응 시간을 안정화하는 방향을 권장합니다.",
                        label(weakest.domainName(), weakest.gameName()) + " 정답률 " + percent(weakest.accuracy())
                ));

        List<AiReportItemResponse> cautions = "reliable".equals(attentionQuality.qualityLevel())
                ? List.of(new AiReportItemResponse(
                        "주의집중 데이터 신뢰 가능",
                        attentionQuality.interpretation(),
                        "신뢰도 점수 " + attentionQuality.qualityScore()
                ))
                : List.of(new AiReportItemResponse(
                        "주의집중 지표 해석 주의",
                        attentionQuality.interpretation(),
                        "신뢰도 점수 " + attentionQuality.qualityScore()
                ));

        return new AiSessionReportResponse(
                overallSummary,
                strengths,
                repeatedMistakes,
                suggestions,
                cautions,
                facts,
                "metric_fallback",
                gameAnalyses
        );
    }

    public Optional<AiSessionReportResponse> createLiveReport(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        List<String> facts = buildFacts(gameMetrics, attentionSummary, attentionQuality);
        List<GameAnalysisResponse> gameAnalyses = gameAnalyses(gameMetrics);
        return llmReportClient.createReport(
                        session,
                        gameMetrics,
                        attentionSummary,
                        attentionQuality,
                        facts
                )
                .map(generated -> new AiSessionReportResponse(
                        generated.overallSummary(),
                        sanitizeStrengths(generated.strengths(), gameMetrics),
                        generated.repeatedMistakes(),
                        generated.nextSessionSuggestion(),
                        generated.cautions(),
                        generated.facts(),
                        generated.source(),
                        mergeGameAnalyses(gameAnalyses, generated.gameAnalyses())
                ));
    }

    private List<GameAnalysisResponse> mergeGameAnalyses(
            List<GameAnalysisResponse> localAnalyses,
            List<GameAnalysisResponse> generatedAnalyses
    ) {
        if (generatedAnalyses == null || generatedAnalyses.isEmpty()) {
            return localAnalyses;
        }

        return localAnalyses.stream()
                .map(local -> generatedAnalyses.stream()
                        .filter(generated -> local.sessionGameId() != null
                                && local.sessionGameId().equals(generated.sessionGameId()))
                        .findFirst()
                        .map(generated -> new GameAnalysisResponse(
                                local.sessionGameId(),
                                local.domainId(),
                                local.domainName(),
                                local.gameId(),
                                local.gameName(),
                                local.difficultyLevel(),
                                local.problemCount(),
                                local.correctCount(),
                                local.wrongCount(),
                                local.accuracyPercent(),
                                local.avgDurationMs(),
                                local.answerChangeCount(),
                                local.tooFastWrongCount(),
                                local.avgFocusScore(),
                                local.focusedRatio(),
                                local.awayRatio(),
                                local.drowsyRatio(),
                                hasText(generated.observation()) ? generated.observation() : local.observation(),
                                hasText(generated.concern()) ? generated.concern() : local.concern(),
                                hasText(generated.recommendation()) ? generated.recommendation() : local.recommendation(),
                                hasText(generated.evidence()) ? generated.evidence() : local.evidence()
                        ))
                        .orElse(local))
                .toList();
    }

    private List<GameAnalysisResponse> gameAnalyses(List<GameMetricRecord> gameMetrics) {
        return gameMetrics.stream()
                .map(metric -> new GameAnalysisResponse(
                        metric.sessionGameId(),
                        metric.domainId(),
                        metric.domainName(),
                        metric.gameId(),
                        metric.gameName(),
                        metric.difficultyLevel(),
                        metric.problemCount(),
                        safeInt(metric.correctCount()),
                        safeInt(metric.wrongCount()),
                        metric.accuracy(),
                        metric.avgDurationMs(),
                        safeInt(metric.answerChangeCount()),
                        safeInt(metric.tooFastWrongCount()),
                        metric.avgFocusScore(),
                        metric.focusedRatio(),
                        metric.awayRatio(),
                        metric.drowsyRatio(),
                        gameObservation(metric),
                        gameConcern(metric),
                        gameRecommendation(metric),
                        gameEvidence(metric)
                ))
                .toList();
    }

    private String gameObservation(GameMetricRecord metric) {
        double accuracy = safeDouble(metric.accuracy());
        if (accuracy >= 80.0) {
            return "정답률이 안정적이며 같은 유형의 과제를 비교적 잘 처리했습니다.";
        }
        if (accuracy >= 60.0) {
            return "정답률은 중간 수준으로, 같은 유형을 한 번 더 확인하면 좋습니다.";
        }
        return "정답률이 낮아 과제 이해, 선택 확신도, 주의 상태를 함께 확인해야 합니다.";
    }

    private String gameConcern(GameMetricRecord metric) {
        if (safeInt(metric.tooFastWrongCount()) > 0) {
            return "빠른 오답이 있어 충분히 확인하기 전 반응했을 가능성이 있습니다.";
        }
        if (safeInt(metric.answerChangeCount()) >= 3) {
            return "답변 변경이 많아 선택 과정의 확신도가 흔들렸을 수 있습니다.";
        }
        if (metric.awayRatio() != null && metric.awayRatio() >= 0.2) {
            return "자리 이탈 또는 시선 이탈 비율이 높아 결과 해석에 주의가 필요합니다.";
        }
        return "두드러진 충동 반응 지표는 크지 않습니다.";
    }

    private String gameRecommendation(GameMetricRecord metric) {
        double accuracy = safeDouble(metric.accuracy());
        if (accuracy >= 80.0 && safeInt(metric.tooFastWrongCount()) == 0) {
            return "다음 회차에서 같은 영역은 유지하거나 난이도 상향을 검토할 수 있습니다.";
        }
        if (safeInt(metric.tooFastWrongCount()) > 0) {
            return "응답 전 멈춤 규칙을 짧게 상기시키고 같은 유형을 재확인하는 것이 좋습니다.";
        }
        return "다음 회차에서 같은 유형을 다시 제시해 정확도와 반응 안정성을 확인하는 것이 좋습니다.";
    }

    private String gameEvidence(GameMetricRecord metric) {
        return "정답률 " + percent(metric.accuracy())
                + ", " + safeInt(metric.correctCount()) + "/" + safeInt(metric.problemCount()) + "문항"
                + ", 평균 " + seconds(metric.avgDurationMs())
                + ", 빠른 오답 " + safeInt(metric.tooFastWrongCount()) + "건"
                + ", 답변 변경 " + safeInt(metric.answerChangeCount()) + "건";
    }

    private List<String> buildFacts(
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        List<String> gameFacts = gameMetrics.stream()
                .limit(4)
                .map(metric -> label(metric.domainName(), metric.gameName())
                        + " 정답률 " + percent(metric.accuracy())
                        + ", 평균 반응 시간 " + seconds(metric.avgDurationMs()))
                .toList();

        String attentionFact = attentionSummary
                .map(summary -> "주의 집중 유지 비율 " + percentRatio(summary.focusedRatio())
                        + ", 화면 이탈 비율 " + percentRatio(summary.awayRatio()))
                .orElse("주의집중 데이터 없음");

        return java.util.stream.Stream.concat(
                        gameFacts.stream(),
                        java.util.stream.Stream.of(
                                attentionFact,
                                "주의집중 신뢰도 " + attentionQuality.qualityLevel()
                                        + " (" + attentionQuality.qualityScore() + ")"
                        )
                )
                .toList();
    }

    private String createOverallSummary(
            String childName,
            GameMetricRecord strongest,
            GameMetricRecord weakest,
            AttentionQualityResponse attentionQuality
    ) {
        if (strongest == null && weakest == null) {
            return childName + "의 이번 회차는 아직 분석할 학습 결과가 충분하지 않습니다.";
        }

        String strongText = strongest == null
                ? "강점 영역은 추가 데이터가 필요"
                : safeName(strongest.domainName(), "강점 영역") + "에서 비교적 안정적인 수행";
        String weakText = weakest == null
                ? "보강 영역은 추가 데이터가 필요"
                : safeName(weakest.domainName(), "보강 영역") + "에서 추가 확인이 필요한 패턴";

        return childName + "의 이번 회차는 " + strongText + "이 관찰되었고, "
                + weakText + "이 함께 확인되었습니다. "
                + attentionQuality.interpretation();
    }

    private Optional<GameMetricRecord> strongestMetric(List<GameMetricRecord> metrics) {
        return metrics.stream()
                .filter(metric -> metric.accuracy() != null)
                .max(Comparator.comparingDouble(GameMetricRecord::accuracy));
    }

    private Optional<GameMetricRecord> weakestMetric(List<GameMetricRecord> metrics) {
        return metrics.stream()
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy));
    }

    private List<AiReportItemResponse> strengthItems(List<GameMetricRecord> gameMetrics) {
        return gameMetrics.stream()
                .filter(metric -> safeDouble(metric.accuracy()) >= 80.0)
                .filter(metric -> safeInt(metric.tooFastWrongCount()) == 0)
                .map(metric -> new AiReportItemResponse(
                        "안정적인 수행: " + label(metric.domainName(), metric.gameName()),
                        "정답률이 높고 성급한 오답 지표가 없어 이번 회차에서 강점으로 볼 수 있는 영역입니다.",
                        gameSummaryEvidence(metric)
                ))
                .toList();
    }

    private List<AiReportItemResponse> sanitizeStrengths(
            List<AiReportItemResponse> generatedStrengths,
            List<GameMetricRecord> gameMetrics
    ) {
        List<AiReportItemResponse> sanitized = generatedStrengths == null
                ? List.of()
                : generatedStrengths.stream()
                        .filter(item -> !containsLowPercentEvidence(item))
                        .toList();
        if (!sanitized.isEmpty()) {
            return sanitized;
        }
        return strengthItems(gameMetrics);
    }

    private boolean containsLowPercentEvidence(AiReportItemResponse item) {
        if (item == null) {
            return true;
        }
        String text = String.join(" ",
                item.title() == null ? "" : item.title(),
                item.detail() == null ? "" : item.detail(),
                item.evidence() == null ? "" : item.evidence()
        );
        Matcher matcher = PERCENT_PATTERN.matcher(text);
        while (matcher.find()) {
            double percent = Double.parseDouble(matcher.group(1));
            if (percent < 80.0) {
                return true;
            }
        }
        return false;
    }

    private AiReportItemResponse emptyItem(String title, String detail) {
        return new AiReportItemResponse(title, detail, "not_enough_data");
    }

    private List<AiReportItemResponse> gameSummaryItems(List<GameMetricRecord> gameMetrics) {
        return gameMetrics.stream()
                .map(metric -> new AiReportItemResponse(
                        "게임 요약: " + label(metric.domainName(), metric.gameName()),
                        gameSummaryDetail(metric),
                        gameSummaryEvidence(metric)
                ))
                .toList();
    }

    private String gameSummaryDetail(GameMetricRecord metric) {
        double accuracy = metric.accuracy() == null || !Double.isFinite(metric.accuracy()) ? 0.0 : metric.accuracy();
        String level = accuracy >= 80.0
                ? "정답률은 안정적인 편입니다."
                : accuracy >= 60.0
                        ? "정답률은 중간 수준으로, 같은 유형을 조금 더 확인하는 것이 좋습니다."
                        : "정답률이 낮아 다음 회차에서 같은 유형을 다시 점검하는 것이 좋습니다.";

        StringBuilder detail = new StringBuilder(level);
        if (metric.avgDurationMs() != null) {
            detail.append(" 평균 반응 시간은 ")
                    .append(rounded(metric.avgDurationMs()))
                    .append("ms입니다.");
        }
        if (safeInt(metric.tooFastWrongCount()) > 0) {
            detail.append(" 빠른 반응 후 오답이 ")
                    .append(safeInt(metric.tooFastWrongCount()))
                    .append("건 있어, 누르기 전 확인 루틴을 함께 볼 필요가 있습니다.");
        } else if (safeInt(metric.answerChangeCount()) > 0) {
            detail.append(" 답변 변경이 ")
                    .append(safeInt(metric.answerChangeCount()))
                    .append("건 있어 선택 과정의 확신도를 함께 관찰하면 좋습니다.");
        } else {
            detail.append(" 뚜렷한 충동 반응 패턴은 크게 보이지 않습니다.");
        }
        return detail.toString();
    }

    private String gameSummaryEvidence(GameMetricRecord metric) {
        return "정답률 " + percent(metric.accuracy())
                + ", 문항 " + safeInt(metric.problemCount()) + "개"
                + ", 평균 " + rounded(metric.avgDurationMs()) + "ms"
                + ", 빠른 오답 " + safeInt(metric.tooFastWrongCount()) + "건";
    }

    private String label(String domainName, String gameName) {
        if (hasText(domainName) && hasText(gameName)) {
            return domainName + " / " + gameName;
        }
        if (hasText(gameName)) {
            return gameName;
        }
        return safeName(domainName, "미분류 영역");
    }

    private String safeName(String value, String fallback) {
        return hasText(value) ? value : fallback;
    }

    private int safeInt(Integer value) {
        return value == null ? 0 : value;
    }

    private String percent(Double value) {
        return value == null ? "N/A" : rounded(value) + "%";
    }

    private String percentRatio(Double value) {
        return value == null ? "N/A" : rounded(value * 100.0) + "%";
    }

    private String rounded(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : String.format("%.1f", value);
    }

    private String seconds(Double milliseconds) {
        return milliseconds == null || !Double.isFinite(milliseconds) ? "N/A" : rounded(milliseconds / 1000.0) + "초";
    }

    private double safeDouble(Double value) {
        return value == null || !Double.isFinite(value) ? 0.0 : value;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
