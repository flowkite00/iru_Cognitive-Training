package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiDomainReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportResponse;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.ActiveGameRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiAnalysisDashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiReportItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiSessionReportResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.GameAnalysisResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.SessionSummaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationResponse;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.auth.CurrentCounselorProvider;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionAnalysisSnapshotService {

    private static final Logger log = LoggerFactory.getLogger(SessionAnalysisSnapshotService.class);
    private static final int RECENT_SESSION_LIMIT = 5;

    private final AiAnalysisRepository repository;
    private final AttentionQualityService attentionQualityService;
    private final StoredAiSessionReportService storedReportService;
    private final TrainingRecommendationService recommendationService;
    private final CurrentCounselorProvider currentCounselorProvider;

    public SessionAnalysisSnapshotService(
            AiAnalysisRepository repository,
            AttentionQualityService attentionQualityService,
            StoredAiSessionReportService storedReportService,
            TrainingRecommendationService recommendationService,
            CurrentCounselorProvider currentCounselorProvider
    ) {
        this.repository = repository;
        this.attentionQualityService = attentionQualityService;
        this.storedReportService = storedReportService;
        this.recommendationService = recommendationService;
        this.currentCounselorProvider = currentCounselorProvider;
    }

    public AiAnalysisDashboardResponse getLatestAnalysis(Long childId, HttpServletRequest httpServletRequest) {
        validatePositive(childId, "childId");
        AuthenticatedCounselor authenticatedCounselor = currentCounselorProvider.get(httpServletRequest);
        if (!repository.existsChildForCounselor(childId, authenticatedCounselor.counselorId())) {
            throw notFound("CHILD_NOT_FOUND", "childId", childId);
        }
        Optional<SessionRecord> latestSession = repository.findLatestCompletedSession(childId);
        if (latestSession.isEmpty()) {
            TrainingRecommendationResponse recommendation = recommendationService.recommend(
                    childId,
                    List.of(),
                    repository.findActiveGames(),
                    attentionQualityService.evaluate(null, Optional.empty(), Optional.empty())
            );
            return new AiAnalysisDashboardResponse(
                    childId,
                    null,
                    "not_enough_data",
                    null,
                    new AiSessionReportResponse(
                            "완료된 훈련 회차가 없어 AI 분석 리포트를 만들 수 없습니다.",
                            List.of(),
                            List.of(),
                            List.of(),
                            List.of(),
                            List.of("completed training session not found"),
                            "not_enough_data",
                            List.of()
                    ),
                    attentionQualityService.evaluate(null, Optional.empty(), Optional.empty()),
                    recommendation
            );
        }
        return buildAnalysis(latestSession.get());
    }

    public AiAnalysisDashboardResponse getSessionAnalysis(
            Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        validatePositive(trainingSessionId, "trainingSessionId");
        AuthenticatedCounselor authenticatedCounselor = currentCounselorProvider.get(httpServletRequest);
        SessionRecord session = repository.findSession(trainingSessionId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("TRAINING_SESSION_NOT_FOUND", "trainingSessionId", trainingSessionId));
        return buildAnalysis(session);
    }

    @Transactional(readOnly = true)
    public AttentionQualityResponse getAttentionQuality(
            Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        validatePositive(trainingSessionId, "trainingSessionId");
        AuthenticatedCounselor authenticatedCounselor = currentCounselorProvider.get(httpServletRequest);
        repository.findSession(trainingSessionId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("TRAINING_SESSION_NOT_FOUND", "trainingSessionId", trainingSessionId));
        return attentionQualityService.evaluate(
                trainingSessionId,
                repository.findAttentionSummary(trainingSessionId),
                repository.findAttentionWindowQuality(trainingSessionId)
        );
    }

    private AiAnalysisDashboardResponse buildAnalysis(SessionRecord session) {
        List<GameMetricRecord> gameMetrics = repository.findGameMetrics(session.trainingSessionId());
        Optional<AttentionSummaryRecord> attentionSummary =
                repository.findAttentionSummary(session.trainingSessionId());
        Optional<AttentionWindowQualityRecord> windowQuality =
                repository.findAttentionWindowQuality(session.trainingSessionId());
        AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                session.trainingSessionId(),
                attentionSummary,
                windowQuality
        );
        AiSessionReportResponse report = createReport(session, gameMetrics, attentionSummary, attentionQuality);
        TrainingRecommendationResponse recommendation = recommendationService.recommend(
                session.childId(),
                repository.findRecentGameMetrics(session.childId(), RECENT_SESSION_LIMIT),
                repository.findActiveGames(),
                attentionQuality
        );

        return new AiAnalysisDashboardResponse(
                session.childId(),
                session.trainingSessionId(),
                "analysis_pending".equals(report.source()) ? "analysis_pending" : "ready",
                new SessionSummaryResponse(
                        session.trainingSessionId(),
                        session.childId(),
                        session.childName(),
                        session.childAge(),
                        session.measuredAt(),
                        session.status()
                ),
                report,
                attentionQuality,
                recommendation
        );
    }

    private AiSessionReportResponse createReport(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        Optional<AiSessionReportResponse> existing =
                storedReportService.findCompletedReportOrRefreshFallback(session.trainingSessionId());
        if (existing.isPresent()) {
            return existing.get();
        }

        try {
            return storedReportService.getOrCreateReport(session.trainingSessionId());
        } catch (RuntimeException exception) {
            log.warn(
                    "Failed to create stored v2 AI report while building analysis snapshot. trainingSessionId={}",
                    session.trainingSessionId(),
                    exception
            );
            return pendingReport(gameMetrics, attentionSummary, attentionQuality);
        }
    }

    private AiSessionReportResponse pendingReport(
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        return new AiSessionReportResponse(
                "AI 분석 리포트가 아직 생성되지 않았습니다. 세션 완료 후 리포트 생성이 끝나면 결과가 표시됩니다.",
                List.of(new AiReportItemResponse(
                        "분석 대기",
                        "저장된 v2 AI 분석 결과가 아직 없습니다.",
                        "training_session_ai_reports v2 report not found"
                )),
                List.of(),
                List.of(),
                List.of(new AiReportItemResponse(
                        "측정 신뢰도",
                        attentionQuality.interpretation(),
                        "신뢰도 점수 " + attentionQuality.qualityScore()
                )),
                buildFacts(gameMetrics, attentionSummary, attentionQuality),
                "analysis_pending",
                gameAnalyses(gameMetrics)
        );
    }

    private List<GameAnalysisResponse> gameAnalyses(List<GameMetricRecord> gameMetrics) {
        return gameMetrics.stream()
                .limit(4)
                .map(metric -> new GameAnalysisResponse(
                        metric.sessionGameId(),
                        metric.domainId(),
                        safeName(metric.domainName(), "미분류 영역"),
                        metric.gameId(),
                        safeName(metric.gameName(), "미분류 게임"),
                        metric.difficultyLevel(),
                        safeInt(metric.problemCount()),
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
                        gameSummaryEvidence(metric)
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
        double accuracy = safeDouble(metric.accuracy());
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

    private List<AiReportItemResponse> reportItems(
            List<AiDomainReportResponse> domainReports,
            String type,
            Map<String, String> evidenceByDomainCode
    ) {
        return domainReports.stream()
                .map(domain -> {
                    List<String> source = "strength".equals(type)
                            ? domain.strengthPoints()
                            : domain.observedPatterns();
                    String detail = firstText(source);
                    if (!hasText(detail)) {
                        return null;
                    }
                    return new AiReportItemResponse(
                            domain.domainName(),
                            detail,
                            evidenceForDomain(domain, evidenceByDomainCode)
                    );
                })
                .filter(item -> item != null)
                .toList();
    }

    private List<AiReportItemResponse> weaknessItems(
            AiReportResponse report,
            Map<String, String> evidenceByDomainCode
    ) {
        List<AiReportItemResponse> domainWeaknesses = report.domainReports().stream()
                .map(domain -> {
                    String detail = firstText(domain.weaknessPoints());
                    if (!hasText(detail)) {
                        return null;
                    }
                    return new AiReportItemResponse(
                            domain.domainName(),
                            detail,
                            evidenceForDomain(domain, evidenceByDomainCode)
                    );
                })
                .filter(item -> item != null)
                .toList();
        if (!domainWeaknesses.isEmpty()) {
            return domainWeaknesses;
        }
        return report.report().overallWeaknesses().stream()
                .map(item -> new AiReportItemResponse("보완 필요", item, "AI 리포트 전체 보완점"))
                .toList();
    }

    private List<AiReportItemResponse> recommendationItems(
            AiReportResponse report,
            Map<String, String> evidenceByDomainCode
    ) {
        List<AiReportItemResponse> domainRecommendations = report.domainReports().stream()
                .filter(domain -> hasText(domain.recommendation()))
                .map(domain -> new AiReportItemResponse(
                        domain.domainName() + " 훈련 제안",
                        domain.recommendation(),
                        evidenceForDomain(domain, evidenceByDomainCode)
                ))
                .toList();
        if (!domainRecommendations.isEmpty()) {
            return domainRecommendations;
        }
        return List.of(new AiReportItemResponse(
                "다음 훈련 제안",
                report.report().counselorRecommendation(),
                "AI 리포트 상담사 추천"
        ));
    }

    private List<AiReportItemResponse> cautionItems(
            AiReportResponse report,
            AttentionQualityResponse attentionQuality,
            Map<String, String> evidenceByDomainCode
    ) {
        List<AiReportItemResponse> observedPatterns = reportItems(
                report.domainReports(),
                "pattern",
                evidenceByDomainCode
        );
        if (!observedPatterns.isEmpty()) {
            return observedPatterns;
        }
        return List.of(new AiReportItemResponse(
                "주의집중 신뢰도",
                attentionQuality.interpretation(),
                        "신뢰도 점수 " + attentionQuality.qualityScore()
        ));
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
                        + ", 평균 반응 시간 " + rounded(metric.avgDurationMs()) + "ms")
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

    private Map<String, String> evidenceByDomainCode(List<GameMetricRecord> gameMetrics) {
        Map<String, String> evidence = new java.util.LinkedHashMap<>();
        for (GameMetricRecord metric : gameMetrics) {
            if (!hasText(metric.domainCode()) || evidence.containsKey(metric.domainCode())) {
                continue;
            }
            evidence.put(
                    metric.domainCode(),
                    label(metric.domainName(), metric.gameName())
                            + " 정답률 " + percent(metric.accuracy())
                            + ", 평균 반응 시간 " + rounded(metric.avgDurationMs()) + "ms"
            );
        }
        return evidence;
    }

    private String evidenceForDomain(
            AiDomainReportResponse domain,
            Map<String, String> evidenceByDomainCode
    ) {
        return evidenceByDomainCode.getOrDefault(
                domain.domainCode(),
                domain.domainName() + " / " + domain.domainCode()
        );
    }

    private String firstText(List<String> values) {
        if (values == null) {
            return null;
        }
        return values.stream()
                .filter(this::hasText)
                .findFirst()
                .orElse(null);
    }

    private String label(String domainName, String gameName) {
        if (hasText(domainName) && hasText(gameName)) {
            return domainName + " / " + gameName;
        }
        if (hasText(gameName)) {
            return gameName;
        }
        return hasText(domainName) ? domainName : "미분류 영역";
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

    private int safeInt(Integer value) {
        return value == null ? 0 : value;
    }

    private String safeName(String value, String fallback) {
        return hasText(value) ? value : fallback;
    }

    private double safeDouble(Double value) {
        return value == null || !Double.isFinite(value) ? 0.0 : value;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private void validatePositive(Long value, String field) {
        if (value == null) {
            throw validationError(field, "required");
        }
        if (value <= 0) {
            throw validationError(field, "must_be_positive");
        }
    }

    private BusinessException validationError(String field, String reason) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Invalid request value.",
                List.of(Map.of("field", field, "reason", reason))
        );
    }

    private BusinessException notFound(String code, String field, Object value) {
        return new BusinessException(
                HttpStatus.NOT_FOUND,
                code,
                "Requested resource was not found.",
                List.of(Map.of("field", field, "reason", "not_found", "value", value))
        );
    }

}
