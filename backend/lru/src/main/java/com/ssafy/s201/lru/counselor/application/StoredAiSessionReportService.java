package com.ssafy.s201.lru.counselor.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportRepository;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportRepository.AiReportRawRow;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiLlmReportClient;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiReportItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiSessionReportResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.GameAnalysisResponse;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StoredAiSessionReportService {

    private static final Logger log = LoggerFactory.getLogger(StoredAiSessionReportService.class);

    public static final String REPORT_VERSION = "v2";
    public static final String PROMPT_VERSION = "external_llm_v3";

    private static final String FALLBACK_REASON = "LLM_UNAVAILABLE_OR_INVALID";
    private static final Pattern RATIO_METRIC_PATTERN =
            Pattern.compile("\\b(focusedRatio|awayRatio|drowsyRatio)\\s*가\\s*(null|\\d+(?:\\.\\d+)?)");

    private final AiAnalysisRepository analysisRepository;
    private final AiReportRepository reportRepository;
    private final AttentionQualityService attentionQualityService;
    private final AiSessionReportService reportService;
    private final AiLlmReportClient llmReportClient;
    private final ObjectMapper objectMapper;
    private final boolean refreshFallbackOnRead;

    public StoredAiSessionReportService(
            AiAnalysisRepository analysisRepository,
            AiReportRepository reportRepository,
            AttentionQualityService attentionQualityService,
            AiSessionReportService reportService,
            AiLlmReportClient llmReportClient,
            ObjectMapper objectMapper,
            @Value("${ai.report.refresh-fallback-on-read:true}") boolean refreshFallbackOnRead
    ) {
        this.analysisRepository = analysisRepository;
        this.reportRepository = reportRepository;
        this.attentionQualityService = attentionQualityService;
        this.reportService = reportService;
        this.llmReportClient = llmReportClient;
        this.objectMapper = objectMapper;
        this.refreshFallbackOnRead = refreshFallbackOnRead;
    }

    public AiSessionReportResponse getOrCreateReport(long trainingSessionId) {
        Optional<AiSessionReportResponse> existing = findCompletedReport(trainingSessionId);
        if (existing.isPresent()) {
            return existing.get();
        }

        Instant dbStartedAt = Instant.now();
        SessionRecord session = analysisRepository.findSession(trainingSessionId)
                .orElseThrow(() -> new IllegalArgumentException("Training session not found: " + trainingSessionId));
        List<GameMetricRecord> gameMetrics = analysisRepository.findGameMetrics(trainingSessionId);
        Optional<AttentionSummaryRecord> attentionSummary = analysisRepository.findAttentionSummary(trainingSessionId);
        Optional<AttentionWindowQualityRecord> windowQuality =
                analysisRepository.findAttentionWindowQuality(trainingSessionId);
        AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                trainingSessionId,
                attentionSummary,
                windowQuality
        );
        Instant dbEndedAt = Instant.now();
        log.info(
                "AI report DB context loaded. trainingSessionId={}, childId={}, gameMetricCount={}, hasAttentionSummary={}, hasWindowQuality={}, startedAt={}, endedAt={}, elapsedMs={}",
                trainingSessionId,
                session.childId(),
                gameMetrics.size(),
                attentionSummary.isPresent(),
                windowQuality.isPresent(),
                dbStartedAt,
                dbEndedAt,
                elapsedMs(dbStartedAt, dbEndedAt)
        );

        JsonNode inputJson = buildInputJson(session, gameMetrics, attentionSummary, attentionQuality);
        String inputJsonText = writeJson(inputJson);
        long inputSummaryId = reportRepository.insertAiInputSummary(
                trainingSessionId,
                inputJsonText,
                sha256(inputJsonText),
                REPORT_VERSION,
                PROMPT_VERSION
        );
        long aiReportId = reportRepository.insertAiReportRunning(
                trainingSessionId,
                inputSummaryId,
                REPORT_VERSION,
                PROMPT_VERSION,
                llmReportClient.modelProvider(),
                llmReportClient.modelName()
        );

        try {
            AiSessionReportResponse report = reportService.createReport(
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality
            );
            report = localizeStoredReport(report);
            if (!"live_llm".equals(report.source())) {
                reportRepository.updateAiReportModel(aiReportId, "metric-fallback", "rule_based");
            }
            String rawResponseJson = writeJson(buildRawResponseJson(report));
            reportRepository.updateAiReportCompleted(
                    aiReportId,
                    report.overallSummary(),
                    report.strengths(),
                    report.repeatedMistakes(),
                    firstRecommendation(report.nextSessionSuggestion()),
                    rawResponseJson
            );
            return report;
        } catch (DataIntegrityViolationException exception) {
            Optional<AiSessionReportResponse> concurrentReport = findCompletedReportAfterConcurrentWrite(
                    trainingSessionId,
                    aiReportId,
                    exception
            );
            if (concurrentReport.isPresent()) {
                return concurrentReport.get();
            }
            markReportFailed(aiReportId, exception);
            throw exception;
        } catch (RuntimeException exception) {
            markReportFailed(aiReportId, exception);
            throw exception;
        }
    }

    public Optional<AiSessionReportResponse> findCompletedReportOrRefreshFallback(long trainingSessionId) {
        Optional<AiReportRawRow> existingRow =
                reportRepository.findCompletedRawReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION);
        if (existingRow.isEmpty()) {
            return Optional.empty();
        }

        AiSessionReportResponse existing = parseStoredReport(existingRow.get());
        if ("live_llm".equals(existing.source())) {
            return Optional.of(existing);
        }
        if (!refreshFallbackOnRead) {
            return Optional.of(existing);
        }

        Optional<AiSessionReportResponse> refreshed = createLiveReportReplacement(existingRow.get(), existing);
        return refreshed.isPresent() ? refreshed : Optional.of(existing);
    }

    @Transactional(readOnly = true)
    public Optional<AiSessionReportResponse> findCompletedReport(long trainingSessionId) {
        return reportRepository.findCompletedRawReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)
                .map(this::parseStoredReport);
    }

    private Optional<AiSessionReportResponse> createLiveReportReplacement(
            AiReportRawRow existingRow,
            AiSessionReportResponse existing
    ) {
        long trainingSessionId = existingRow.trainingSessionId();
        Instant dbStartedAt = Instant.now();
        SessionRecord session = analysisRepository.findSession(trainingSessionId)
                .orElseThrow(() -> new IllegalArgumentException("Training session not found: " + trainingSessionId));
        List<GameMetricRecord> gameMetrics = analysisRepository.findGameMetrics(trainingSessionId);
        Optional<AttentionSummaryRecord> attentionSummary = analysisRepository.findAttentionSummary(trainingSessionId);
        Optional<AttentionWindowQualityRecord> windowQuality =
                analysisRepository.findAttentionWindowQuality(trainingSessionId);
        AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                trainingSessionId,
                attentionSummary,
                windowQuality
        );
        Instant dbEndedAt = Instant.now();
        log.info(
                "AI report refresh DB context loaded. trainingSessionId={}, childId={}, gameMetricCount={}, hasAttentionSummary={}, hasWindowQuality={}, startedAt={}, endedAt={}, elapsedMs={}",
                trainingSessionId,
                session.childId(),
                gameMetrics.size(),
                attentionSummary.isPresent(),
                windowQuality.isPresent(),
                dbStartedAt,
                dbEndedAt,
                elapsedMs(dbStartedAt, dbEndedAt)
        );

        try {
            Optional<AiSessionReportResponse> liveReport = reportService.createLiveReport(
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality
            );
            if (liveReport.isEmpty()) {
                if (!"analysis_pending".equals(existing.source())) {
                    return Optional.empty();
                }
                AiSessionReportResponse fallbackReport = reportService.createReport(
                        session,
                        gameMetrics,
                        attentionSummary,
                        attentionQuality
                );
                return replaceCompletedFallbackReport(
                        existingRow,
                        session,
                        gameMetrics,
                        attentionSummary,
                        attentionQuality,
                        fallbackReport
                );
            }

            return replaceCompletedFallbackReport(
                    existingRow,
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality,
                    liveReport.get()
            );
        } catch (RuntimeException exception) {
            log.warn(
                    "Failed to replace stored fallback AI report with live LLM report. trainingSessionId={}, aiReportId={}",
                    trainingSessionId,
                    existingRow.aiReportId(),
                    exception
            );
            return Optional.empty();
        }
    }

    private Optional<AiSessionReportResponse> replaceCompletedFallbackReport(
            AiReportRawRow existingRow,
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            AiSessionReportResponse report
    ) {
        report = localizeStoredReport(report);
        long trainingSessionId = existingRow.trainingSessionId();
        JsonNode inputJson = buildInputJson(session, gameMetrics, attentionSummary, attentionQuality);
        String inputJsonText = writeJson(inputJson);
        long inputSummaryId = reportRepository.insertAiInputSummary(
                trainingSessionId,
                inputJsonText,
                sha256(inputJsonText),
                REPORT_VERSION,
                PROMPT_VERSION
        );
        int updatedCount = reportRepository.replaceCompletedFallbackReport(
                existingRow.aiReportId(),
                inputSummaryId,
                "live_llm".equals(report.source()) ? llmReportClient.modelProvider() : "metric-fallback",
                "live_llm".equals(report.source()) ? llmReportClient.modelName() : "rule_based",
                report.overallSummary(),
                report.strengths(),
                report.repeatedMistakes(),
                firstRecommendation(report.nextSessionSuggestion()),
                writeJson(buildRawResponseJson(report))
        );
        if (updatedCount != 1) {
            log.info(
                    "Stored fallback AI report was already refreshed or removed. trainingSessionId={}, aiReportId={}",
                    trainingSessionId,
                    existingRow.aiReportId()
            );
            return Optional.empty();
        }
        return Optional.of(report);
    }

    private Optional<AiSessionReportResponse> findCompletedReportAfterConcurrentWrite(
            long trainingSessionId,
            long aiReportId,
            DataIntegrityViolationException exception
    ) {
        Optional<AiSessionReportResponse> concurrentReport = findCompletedReport(trainingSessionId);
        if (concurrentReport.isEmpty()) {
            return Optional.empty();
        }
        log.info(
                "Stored v2 AI report was created concurrently. trainingSessionId={}, aiReportId={}",
                trainingSessionId,
                aiReportId,
                exception
        );
        markReportFailed(aiReportId, "SUPERSEDED_BY_CONCURRENT_COMPLETED_REPORT");
        return concurrentReport;
    }

    private void markReportFailed(long aiReportId, RuntimeException exception) {
        markReportFailed(aiReportId, exception.getMessage());
    }

    private void markReportFailed(long aiReportId, String errorMessage) {
        try {
            reportRepository.updateAiReportFailed(aiReportId, errorMessage);
        } catch (RuntimeException failureUpdateException) {
            log.warn("Failed to mark stored AI report as failed. aiReportId={}", aiReportId, failureUpdateException);
        }
    }

    private JsonNode buildInputJson(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", session);
        payload.put("gameMetrics", gameMetrics);
        payload.put("attentionSummary", attentionSummary.orElse(null));
        payload.put("attentionQuality", attentionQuality);
        payload.put("facts", buildFacts(gameMetrics, attentionSummary, attentionQuality));
        return objectMapper.valueToTree(payload);
    }

    private ObjectNode buildRawResponseJson(AiSessionReportResponse report) {
        ObjectNode root = objectMapper.createObjectNode();
        root.put("source", report.source());
        root.put("reportVersion", REPORT_VERSION);
        root.put("promptVersion", PROMPT_VERSION);
        if (!"live_llm".equals(report.source())) {
            root.put("fallbackReason", FALLBACK_REASON);
        }
        root.set("report", objectMapper.valueToTree(report));
        return root;
    }

    private AiSessionReportResponse parseStoredReport(AiReportRawRow row) {
        if (row.rawResponseJson() == null || row.rawResponseJson().isBlank()) {
            throw new IllegalStateException("Stored AI report raw_response_json is empty.");
        }
        try {
            JsonNode root = objectMapper.readTree(row.rawResponseJson());
            JsonNode reportNode = root.path("report");
            if (reportNode.isMissingNode() || reportNode.isNull()) {
                throw new IllegalStateException("Stored AI report does not contain report payload.");
            }
            return localizeStoredReport(objectMapper.treeToValue(reportNode, AiSessionReportResponse.class));
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Failed to parse stored AI report.", exception);
        }
    }

    private AiSessionReportResponse localizeStoredReport(AiSessionReportResponse report) {
        return new AiSessionReportResponse(
                localizeText(report.overallSummary()),
                localizeItems(report.strengths()),
                localizeItems(report.repeatedMistakes()),
                localizeItems(report.nextSessionSuggestion()),
                localizeItems(report.cautions()),
                report.facts() == null ? List.of() : report.facts().stream().map(this::localizeText).toList(),
                report.source(),
                localizeGameAnalyses(report.gameAnalyses())
        );
    }

    private List<AiReportItemResponse> localizeItems(List<AiReportItemResponse> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
                .map(item -> new AiReportItemResponse(
                        localizeText(item.title()),
                        localizeText(item.detail()),
                        localizeText(item.evidence())
                ))
                .toList();
    }

    private List<GameAnalysisResponse> localizeGameAnalyses(List<GameAnalysisResponse> gameAnalyses) {
        if (gameAnalyses == null) {
            return List.of();
        }
        return gameAnalyses.stream()
                .map(item -> new GameAnalysisResponse(
                        item.sessionGameId(),
                        item.domainId(),
                        item.domainName(),
                        item.gameId(),
                        item.gameName(),
                        item.difficultyLevel(),
                        item.problemCount(),
                        item.correctCount(),
                        item.wrongCount(),
                        item.accuracyPercent(),
                        item.avgDurationMs(),
                        item.answerChangeCount(),
                        item.tooFastWrongCount(),
                        item.avgFocusScore(),
                        item.focusedRatio(),
                        item.awayRatio(),
                        item.drowsyRatio(),
                        localizeText(item.observation()),
                        localizeText(item.concern()),
                        localizeText(item.recommendation()),
                        localizeText(item.evidence())
                ))
                .toList();
    }

    private String localizeText(String value) {
        if (value == null) {
            return null;
        }
        return localizeMetricRatios(value)
                .replace("attentionQuality", "주의집중 신뢰도")
                .replace("qualityLevel", "신뢰도 수준")
                .replace("qualityScore", "신뢰도 점수")
                .replace("low_confidence", "신뢰 낮음")
                .replace("low confidence", "신뢰 낮음")
                .replace("shouldExcludeFromTrend", "추세 해석 제외 권장")
                .replace("gameMetricSummary", "게임 지표 요약")
                .replace("compressionPolicy", "입력 축약 기준")
                .replace("includedGameMetricLimit", "포함된 게임 지표 수")
                .replace("sessionGameId", "게임 회차 ID")
                .replace("domainCode", "영역 코드")
                .replace("ruleBasedRecommendation", "추천 기준")
                .replace("not_enough_data", "데이터 부족")
                .replace("training_session_ai_reports v2 report not found", "저장된 AI 분석 리포트가 아직 없습니다")
                .replace("answerChangeCount", "답변 변경 횟수")
                .replace("tooFastWrongCount", "빠른 오답 수")
                .replace("focusedRatio", "집중 유지 비율")
                .replace("awayRatio", "화면 이탈 비율")
                .replace("drowsyRatio", "졸림 비율")
                .replace("avgFocusScore", "평균 집중도")
                .replace("avgDurationSeconds", "평균 반응 시간")
                .replace("avgDurationMs", "평균 반응 시간")
                .replace("difficultyLevel", "난이도")
                .replace("problemCount", "문항 수")
                .replace("correctCount", "정답 수")
                .replace("wrongCount", "오답 수")
                .replace("accuracy", "정답률")
                .replace("avg duration", "평균 반응 시간")
                .replace("attention focused", "주의 집중 유지 비율")
                .replace("attention data unavailable", "주의집중 데이터 없음")
                .replace("attention quality", "주의집중 신뢰도")
                .replace("quality score", "신뢰도 점수")
                .replace("AI report counselor recommendation", "AI 리포트 상담사 추천")
                .replace("AI report overall weakness", "AI 리포트 전체 보완점")
                .replace("확인되지 않음이므로", "확인되지 않아")
                .replace("확인되지 않음으로", "확인되지 않아")
                .replace("확인되지 않음입니다", "확인되지 않습니다")
                .replace(", away", ", 화면 이탈 비율");
    }

    private String localizeMetricRatios(String value) {
        Matcher matcher = RATIO_METRIC_PATTERN.matcher(value);
        StringBuilder builder = new StringBuilder();
        while (matcher.find()) {
            String label = switch (matcher.group(1)) {
                case "focusedRatio" -> "집중 유지 비율";
                case "awayRatio" -> "화면 이탈 비율";
                case "drowsyRatio" -> "졸림 비율";
                default -> matcher.group(1);
            };
            String rawMetricValue = matcher.group(2);
            String replacement = "null".equals(rawMetricValue)
                    ? label + "이 확인되지 않음"
                    : label + "이 " + percentRatio(Double.parseDouble(rawMetricValue));
            matcher.appendReplacement(builder, Matcher.quoteReplacement(replacement));
        }
        matcher.appendTail(builder);
        return builder.toString();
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

    private String firstRecommendation(List<AiReportItemResponse> suggestions) {
        if (suggestions == null || suggestions.isEmpty()) {
            return null;
        }
        AiReportItemResponse first = suggestions.get(0);
        if (first.detail() != null && !first.detail().isBlank()) {
            return first.detail();
        }
        return first.title();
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

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private long elapsedMs(Instant startedAt, Instant endedAt) {
        return Duration.between(startedAt, endedAt).toMillis();
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Failed to write JSON", exception);
        }
    }

    private String sha256(String value) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            return HexFormat.of().formatHex(digest.digest(value.getBytes(StandardCharsets.UTF_8)));
        } catch (NoSuchAlgorithmException exception) {
            throw new IllegalStateException("SHA-256 is not available", exception);
        }
    }
}
