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
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class StoredAiSessionReportService {

    public static final String REPORT_VERSION = "v2";
    public static final String PROMPT_VERSION = "external_llm_v1";

    private static final String FALLBACK_REASON = "LLM_UNAVAILABLE_OR_INVALID";

    private final AiAnalysisRepository analysisRepository;
    private final AiReportRepository reportRepository;
    private final AttentionQualityService attentionQualityService;
    private final AiSessionReportService reportService;
    private final AiLlmReportClient llmReportClient;
    private final ObjectMapper objectMapper;

    public StoredAiSessionReportService(
            AiAnalysisRepository analysisRepository,
            AiReportRepository reportRepository,
            AttentionQualityService attentionQualityService,
            AiSessionReportService reportService,
            AiLlmReportClient llmReportClient,
            ObjectMapper objectMapper
    ) {
        this.analysisRepository = analysisRepository;
        this.reportRepository = reportRepository;
        this.attentionQualityService = attentionQualityService;
        this.reportService = reportService;
        this.llmReportClient = llmReportClient;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AiSessionReportResponse getOrCreateReport(long trainingSessionId) {
        Optional<AiSessionReportResponse> existing = findCompletedReport(trainingSessionId);
        if (existing.isPresent()) {
            return existing.get();
        }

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
        } catch (RuntimeException exception) {
            reportRepository.updateAiReportFailed(aiReportId, exception.getMessage());
            throw exception;
        }
    }

    @Transactional(readOnly = true)
    public Optional<AiSessionReportResponse> findCompletedReport(long trainingSessionId) {
        return reportRepository.findCompletedRawReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)
                .map(this::parseStoredReport);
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
            return objectMapper.treeToValue(reportNode, AiSessionReportResponse.class);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("Failed to parse stored AI report.", exception);
        }
    }

    private List<String> buildFacts(
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
        List<String> gameFacts = gameMetrics.stream()
                .limit(4)
                .map(metric -> label(metric.domainName(), metric.gameName())
                        + " accuracy " + percent(metric.accuracy())
                        + ", avg duration " + rounded(metric.avgDurationMs()) + "ms")
                .toList();
        String attentionFact = attentionSummary
                .map(summary -> "attention focused " + percentRatio(summary.focusedRatio())
                        + ", away " + percentRatio(summary.awayRatio()))
                .orElse("attention data unavailable");
        return java.util.stream.Stream.concat(
                        gameFacts.stream(),
                        java.util.stream.Stream.of(
                                attentionFact,
                                "attention quality " + attentionQuality.qualityLevel()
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
        return hasText(domainName) ? domainName : "unknown area";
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
