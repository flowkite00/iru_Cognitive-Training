package com.ssafy.s201.lru.aireport.application;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.node.ObjectNode;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportLlmClient;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportLlmClient.AiReportGenerationResult;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportRepository;
import com.ssafy.s201.lru.aireport.infrastructure.AiReportRepository.AiDomainReportInsert;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportStatusResponse;
import com.ssafy.s201.lru.global.auth.CurrentCounselorProvider;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiReportService {

    private static final String REPORT_VERSION = "v1";
    private static final String PROMPT_VERSION = "v1";
    private static final int MAX_DOMAIN_SUMMARY_ROWS = 12;
    private static final int MAX_GAME_SUMMARY_ROWS = 12;
    private static final int MAX_TEXT_FIELD_LENGTH = 200;
    private static final List<String> SESSION_SUMMARY_FIELDS = List.of(
            "training_session_id",
            "child_id",
            "child_name",
            "child_age",
            "measured_at",
            "status",
            "session_started_at",
            "session_ended_at",
            "total_problem_count",
            "total_correct_count",
            "total_wrong_count",
            "accuracy_rate",
            "avg_duration_ms",
            "avg_answer_change_count",
            "avg_focus_score",
            "avg_engagement_score",
            "focused_ratio",
            "wandering_ratio",
            "drowsy_ratio",
            "away_ratio",
            "max_away_duration_ms",
            "total_away_duration_ms"
    );
    private static final List<String> DOMAIN_SUMMARY_FIELDS = List.of(
            "domain_id",
            "domain_code",
            "domain_name",
            "game_count",
            "completed_game_count",
            "problem_count",
            "correct_count",
            "wrong_count",
            "accuracy_rate",
            "avg_duration_ms",
            "avg_answer_change_count",
            "avg_game_score",
            "avg_focus_score",
            "avg_engagement_score",
            "focused_ratio",
            "wandering_ratio",
            "drowsy_ratio",
            "away_ratio",
            "max_away_duration_ms",
            "total_away_duration_ms"
    );
    private static final List<String> GAME_SUMMARY_FIELDS = List.of(
            "session_game_id",
            "domain_code",
            "domain_name",
            "game_code",
            "game_name",
            "game_order",
            "difficulty_level_snapshot",
            "game_status",
            "game_duration_ms",
            "problem_count",
            "correct_count",
            "wrong_count",
            "accuracy_rate",
            "avg_duration_ms",
            "avg_answer_change_count",
            "avg_game_score",
            "avg_focus_score",
            "avg_engagement_score",
            "focused_ratio",
            "wandering_ratio",
            "drowsy_ratio",
            "away_ratio",
            "max_away_duration_ms",
            "total_away_duration_ms",
            "game_attention_class",
            "game_attention_confidence"
    );

    private final AiReportRepository repository;
    private final AiReportRunTransactionService reportRunTransactionService;
    private final AiReportLlmClient llmClient;
    private final ObjectMapper objectMapper;
    private final CurrentCounselorProvider currentCounselorProvider;

    public AiReportService(
            AiReportRepository repository,
            AiReportRunTransactionService reportRunTransactionService,
            AiReportLlmClient llmClient,
            ObjectMapper objectMapper,
            CurrentCounselorProvider currentCounselorProvider
    ) {
        this.repository = repository;
        this.reportRunTransactionService = reportRunTransactionService;
        this.llmClient = llmClient;
        this.objectMapper = objectMapper;
        this.currentCounselorProvider = currentCounselorProvider;
    }

    public AiReportResponse getOrCreateReport(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselorProvider.get(httpServletRequest).counselorId());
        return repository.findCompletedReport(sessionId, REPORT_VERSION, PROMPT_VERSION)
                .orElseGet(() -> generateReport(sessionId));
    }

    @Transactional(readOnly = true)
    public AiReportStatusResponse getReportStatus(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselorProvider.get(httpServletRequest).counselorId());
        return repository.findLatestReportStatus(sessionId)
                .orElse(new AiReportStatusResponse(sessionId, "NOT_CREATED", null));
    }

    public AiReportResponse retryReport(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselorProvider.get(httpServletRequest).counselorId());
        return repository.findCompletedReport(sessionId, REPORT_VERSION, PROMPT_VERSION)
                .orElseGet(() -> generateReport(sessionId));
    }

    private AiReportResponse generateReport(long trainingSessionId) {
        Map<String, Object> sessionSummary = repository.findSessionSummary(trainingSessionId)
                .orElseThrow(() -> notFound("TRAINING_SESSION_NOT_FOUND", "Training session not found."));
        if (!Boolean.TRUE.equals(sessionSummary.get("is_completed_bool"))
                && !"COMPLETED".equalsIgnoreCase(String.valueOf(sessionSummary.get("status")))) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "TRAINING_SESSION_NOT_COMPLETED",
                    "Training session is not completed.",
                    List.of(Map.of("field", "trainingSessionId", "reason", "not_completed", "value", trainingSessionId))
            );
        }
        if (repository.existsCompletedReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)) {
            return repository.findCompletedReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)
                    .orElseThrow(() -> new IllegalStateException("Completed report exists but cannot be loaded"));
        }

        JsonNode inputJson = buildInputJson(
                sessionSummary,
                repository.findDomainSummaries(trainingSessionId),
                repository.findGameSummaries(trainingSessionId)
        );
        String inputJsonText = writeJson(inputJson);
        long aiReportId = reportRunTransactionService.createRunningReport(
                trainingSessionId,
                inputJsonText,
                sha256(inputJsonText),
                REPORT_VERSION,
                PROMPT_VERSION,
                llmClient.modelProvider(),
                llmClient.modelName()
        );

        try {
            AiReportGenerationResult generated = llmClient.generate(inputJson);
            validateGeneratedReport(generated);
            repository.updateAiReportCompleted(
                    aiReportId,
                    generated.overallSummary(),
                    generated.overallStrengths(),
                    generated.overallWeaknesses(),
                    generated.counselorRecommendation(),
                    writeJson(generated.rawResponse())
            );
            repository.insertAiDomainReports(
                    aiReportId,
                    trainingSessionId,
                    generated.domainReports().stream()
                            .map(domain -> new AiDomainReportInsert(
                                    resolveDomainId(domain.domainCode(), repository.findDomainSummaries(trainingSessionId)),
                                    domain.domainCode(),
                                    domain.domainName(),
                                    domain.domainSummary(),
                                    domain.strengthPoints(),
                                    domain.weaknessPoints(),
                                    domain.observedPatterns(),
                                    domain.recommendation()
                            ))
                            .toList()
            );
        } catch (DataIntegrityViolationException exception) {
            return repository.findCompletedReport(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)
                    .map(report -> {
                        reportRunTransactionService.markFailed(aiReportId, "SUPERSEDED_BY_CONCURRENT_COMPLETED_REPORT");
                        return report;
                    })
                    .orElseThrow(() -> {
                        reportRunTransactionService.markFailed(aiReportId, exception.getMessage());
                        return exception;
                    });
        } catch (RuntimeException exception) {
            reportRunTransactionService.markFailed(aiReportId, exception.getMessage());
            throw exception;
        }

        return repository.findReportWithDomains(trainingSessionId, REPORT_VERSION, PROMPT_VERSION)
                .orElseThrow(() -> new IllegalStateException("AI report was generated but cannot be loaded"));
    }

    private JsonNode buildInputJson(
            Map<String, Object> sessionSummary,
            List<Map<String, Object>> domainSummaries,
            List<Map<String, Object>> gameSummaries
    ) {
        ObjectNode input = objectMapper.createObjectNode();
        input.set("session_summary", objectMapper.valueToTree(compactRow(sessionSummary, SESSION_SUMMARY_FIELDS)));
        input.set("domain_summaries", objectMapper.valueToTree(compactRows(
                domainSummaries,
                DOMAIN_SUMMARY_FIELDS,
                MAX_DOMAIN_SUMMARY_ROWS
        )));
        input.set("game_summaries", objectMapper.valueToTree(compactRows(
                representativeGameSummaries(gameSummaries),
                GAME_SUMMARY_FIELDS,
                MAX_GAME_SUMMARY_ROWS
        )));
        input.set("compression_policy", objectMapper.valueToTree(Map.of(
                "raw_domain_summary_count", domainSummaries == null ? 0 : domainSummaries.size(),
                "raw_game_summary_count", gameSummaries == null ? 0 : gameSummaries.size(),
                "included_domain_summary_limit", MAX_DOMAIN_SUMMARY_ROWS,
                "included_game_summary_limit", MAX_GAME_SUMMARY_ROWS,
                "text_field_limit", MAX_TEXT_FIELD_LENGTH,
                "game_selection", "weakest, strongest, slowest average duration, then original order"
        )));
        return input;
    }

    private List<Map<String, Object>> representativeGameSummaries(List<Map<String, Object>> rows) {
        if (rows == null || rows.size() <= MAX_GAME_SUMMARY_ROWS) {
            return rows == null ? List.of() : rows;
        }

        java.util.ArrayList<Map<String, Object>> selected = new java.util.ArrayList<>();
        addRowCandidate(selected, rows.stream()
                .filter(row -> numberValue(row.get("accuracy_rate")) != null)
                .min(java.util.Comparator.comparingDouble(row -> numberValue(row.get("accuracy_rate"))))
                .orElse(null));
        addRowCandidate(selected, rows.stream()
                .filter(row -> numberValue(row.get("accuracy_rate")) != null)
                .max(java.util.Comparator.comparingDouble(row -> numberValue(row.get("accuracy_rate"))))
                .orElse(null));
        addRowCandidate(selected, rows.stream()
                .filter(row -> numberValue(row.get("avg_duration_ms")) != null)
                .max(java.util.Comparator.comparingDouble(row -> numberValue(row.get("avg_duration_ms"))))
                .orElse(null));

        for (Map<String, Object> row : rows) {
            if (selected.size() >= MAX_GAME_SUMMARY_ROWS) {
                break;
            }
            addRowCandidate(selected, row);
        }
        return List.copyOf(selected);
    }

    private void addRowCandidate(List<Map<String, Object>> selected, Map<String, Object> candidate) {
        if (candidate == null) {
            return;
        }
        Object candidateId = candidate.get("session_game_id");
        boolean exists = selected.stream().anyMatch(row -> {
            Object rowId = row.get("session_game_id");
            if (candidateId != null && rowId != null) {
                return candidateId.equals(rowId);
            }
            return row.equals(candidate);
        });
        if (!exists) {
            selected.add(candidate);
        }
    }

    private List<Map<String, Object>> compactRows(
            List<Map<String, Object>> rows,
            List<String> allowedFields,
            int limit
    ) {
        if (rows == null || rows.isEmpty()) {
            return List.of();
        }
        return rows.stream()
                .limit(Math.max(1, limit))
                .map(row -> compactRow(row, allowedFields))
                .toList();
    }

    private Map<String, Object> compactRow(Map<String, Object> row, List<String> allowedFields) {
        Map<String, Object> compact = new java.util.LinkedHashMap<>();
        if (row == null) {
            return compact;
        }
        for (String field : allowedFields) {
            if (row.containsKey(field)) {
                compact.put(field, compactValue(row.get(field)));
            }
        }
        return compact;
    }

    private Object compactValue(Object value) {
        if (value instanceof String text) {
            String normalized = text.replaceAll("\\s+", " ").trim();
            return normalized.length() <= MAX_TEXT_FIELD_LENGTH
                    ? normalized
                    : normalized.substring(0, MAX_TEXT_FIELD_LENGTH) + "...";
        }
        return value;
    }

    private Double numberValue(Object value) {
        return value instanceof Number number ? number.doubleValue() : null;
    }

    private Long resolveDomainId(String domainCode, List<Map<String, Object>> domainSummaries) {
        return domainSummaries.stream()
                .filter(row -> domainCode.equals(row.get("domain_code")))
                .map(row -> row.get("domain_id"))
                .filter(Number.class::isInstance)
                .map(Number.class::cast)
                .map(Number::longValue)
                .findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Unknown domain code: " + domainCode));
    }

    private void validateGeneratedReport(AiReportGenerationResult generated) {
        if (generated == null) {
            throw new IllegalArgumentException("AI report response is null");
        }
        if (isBlank(generated.overallSummary())) {
            throw new IllegalArgumentException("overall_summary is required");
        }
        if (generated.domainReports() == null || generated.domainReports().isEmpty()) {
            throw new IllegalArgumentException("domain_reports is required");
        }
        for (var domain : generated.domainReports()) {
            if (isBlank(domain.domainCode())) {
                throw new IllegalArgumentException("domain_reports.domain_code is required");
            }
            if (isBlank(domain.domainSummary())) {
                throw new IllegalArgumentException("domain_reports.domain_summary is required");
            }
        }
    }

    private long validateTrainingSessionId(Long trainingSessionId) {
        if (trainingSessionId == null || trainingSessionId <= 0) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Invalid request value.",
                    List.of(Map.of("field", "trainingSessionId", "reason", "must_be_positive"))
            );
        }
        return trainingSessionId;
    }

    private BusinessException notFound(String code, String message) {
        return new BusinessException(HttpStatus.NOT_FOUND, code, message, List.of());
    }

    private void validateTrainingSessionOwnership(long trainingSessionId, long counselorId) {
        if (!repository.existsTrainingSessionForCounselor(trainingSessionId, counselorId)) {
            throw notFound("TRAINING_SESSION_NOT_FOUND", "Training session not found.");
        }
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

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }
}
