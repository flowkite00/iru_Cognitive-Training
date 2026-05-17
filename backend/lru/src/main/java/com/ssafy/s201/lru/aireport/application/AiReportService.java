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
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.HexFormat;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiReportService {

    private static final String REPORT_VERSION = "v1";
    private static final String PROMPT_VERSION = "v1";

    private final AiReportRepository repository;
    private final AiReportLlmClient llmClient;
    private final ObjectMapper objectMapper;

    public AiReportService(
            AiReportRepository repository,
            AiReportLlmClient llmClient,
            ObjectMapper objectMapper
    ) {
        this.repository = repository;
        this.llmClient = llmClient;
        this.objectMapper = objectMapper;
    }

    @Transactional
    public AiReportResponse getOrCreateReport(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselor(httpServletRequest).counselorId());
        return repository.findLatestCompletedReport(sessionId)
                .orElseGet(() -> generateReport(sessionId));
    }

    @Transactional(readOnly = true)
    public AiReportStatusResponse getReportStatus(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselor(httpServletRequest).counselorId());
        return repository.findLatestReportStatus(sessionId)
                .orElse(new AiReportStatusResponse(sessionId, "NOT_CREATED", null));
    }

    @Transactional
    public AiReportResponse retryReport(Long trainingSessionId, HttpServletRequest httpServletRequest) {
        long sessionId = validateTrainingSessionId(trainingSessionId);
        validateTrainingSessionOwnership(sessionId, currentCounselor(httpServletRequest).counselorId());
        return repository.findLatestCompletedReport(sessionId)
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
            return repository.findLatestCompletedReport(trainingSessionId)
                    .orElseThrow(() -> new IllegalStateException("Completed report exists but cannot be loaded"));
        }

        JsonNode inputJson = buildInputJson(
                sessionSummary,
                repository.findDomainSummaries(trainingSessionId),
                repository.findGameSummaries(trainingSessionId)
        );
        String inputJsonText = writeJson(inputJson);
        long inputSummaryId = repository.insertAiInputSummary(
                trainingSessionId,
                inputJsonText,
                sha256(inputJsonText),
                REPORT_VERSION,
                PROMPT_VERSION
        );
        long aiReportId = repository.insertAiReportRunning(
                trainingSessionId,
                inputSummaryId,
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
        } catch (RuntimeException exception) {
            repository.updateAiReportFailed(aiReportId, exception.getMessage());
            throw exception;
        }

        return repository.findReportWithDomains(trainingSessionId)
                .orElseThrow(() -> new IllegalStateException("AI report was generated but cannot be loaded"));
    }

    private JsonNode buildInputJson(
            Map<String, Object> sessionSummary,
            List<Map<String, Object>> domainSummaries,
            List<Map<String, Object>> gameSummaries
    ) {
        ObjectNode input = objectMapper.createObjectNode();
        input.set("session_summary", objectMapper.valueToTree(sessionSummary));
        input.set("domain_summaries", objectMapper.valueToTree(domainSummaries));
        input.set("game_summaries", objectMapper.valueToTree(gameSummaries));
        return input;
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

    private AuthenticatedCounselor currentCounselor(HttpServletRequest request) {
        Object authenticatedCounselor = request.getAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE);
        if (authenticatedCounselor instanceof AuthenticatedCounselor value) {
            return value;
        }
        throw new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "UNAUTHORIZED",
                "Authentication is required.",
                List.of()
        );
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
