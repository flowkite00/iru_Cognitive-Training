package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationIds;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationScore;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationTrace;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiReportItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiSessionReportResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.GameAnalysisResponse;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiLlmReportClient {

    private static final Logger log = LoggerFactory.getLogger(AiLlmReportClient.class);
    private static final int COMPACT_RETRY_GAME_METRIC_LIMIT = 4;
    private static final int COMPACT_RETRY_FACT_LIMIT = 4;
    private static final int COMPACT_RETRY_MAX_TOKENS = 1200;
    private static final Pattern RATIO_METRIC_PATTERN =
            Pattern.compile("\\b(focusedRatio|awayRatio|drowsyRatio)\\s*가\\s*(null|\\d+(?:\\.\\d+)?)");

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean enabled;
    private final String baseUrl;
    private final String apiKey;
    private final String model;
    private final Duration timeout;
    private final double temperature;
    private final int maxTokens;
    private final int gameMetricLimit;
    private final int factLimit;
    private final LangfuseTraceClient langfuseTraceClient;
    private final LlmJudgeClient llmJudgeClient;

    public AiLlmReportClient(
            ObjectMapper objectMapper,
            LangfuseTraceClient langfuseTraceClient,
            LlmJudgeClient llmJudgeClient,
            @Value("${ai.llm.enabled:false}") boolean enabled,
            @Value("${ai.llm.base-url:http://54.180.105.199:8000/v1}") String baseUrl,
            @Value("${ai.llm.api-key:}") String apiKey,
            @Value("${ai.llm.model:lru-qwen3-4b-lora}") String model,
            @Value("${ai.llm.timeout-seconds:8}") long timeoutSeconds,
            @Value("${ai.llm.temperature:0.2}") double temperature,
            @Value("${ai.llm.max-tokens:900}") int maxTokens,
            @Value("${ai.llm.report.game-metric-limit:8}") int gameMetricLimit,
            @Value("${ai.llm.report.fact-limit:8}") int factLimit
    ) {
        this.objectMapper = llmObjectMapper(objectMapper);
        this.langfuseTraceClient = langfuseTraceClient;
        this.llmJudgeClient = llmJudgeClient;
        this.enabled = enabled;
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.apiKey = apiKey;
        this.model = model;
        this.timeout = Duration.ofSeconds(Math.max(1, timeoutSeconds));
        this.temperature = temperature;
        this.maxTokens = Math.max(256, maxTokens);
        this.gameMetricLimit = Math.max(1, gameMetricLimit);
        this.factLimit = Math.max(1, factLimit);
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(this.timeout)
                .build();
    }

    public Optional<AiSessionReportResponse> createReport(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            List<String> fallbackFacts
    ) {
        if (!enabled || !hasText(baseUrl)) {
            return Optional.empty();
        }

        Instant startedAt = Instant.now();
        List<LlmAttemptConfig> attempts = attemptConfigs();
        for (int attemptIndex = 0; attemptIndex < attempts.size(); attemptIndex++) {
            LlmAttemptConfig attempt = attempts.get(attemptIndex);
            Instant attemptStartedAt = attemptIndex == 0 ? startedAt : Instant.now();
            Map<String, Object> payload = reportPayload(
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality,
                    fallbackFacts,
                    attempt.gameMetricLimit(),
                    attempt.factLimit(),
                    attempt.compact()
            );
            int requestBodyBytes = 0;
            Map<String, Object> responseUsage = Map.of();
            Map<String, Object> metadata = attemptMetadata(attempt, attemptIndex + 1, attempts.size());

            try {
                LlmRequestPayload requestPayload = buildRequestPayload(payload, attempt.maxTokens());
                String requestBody = requestPayload.body();
                requestBodyBytes = utf8Bytes(requestBody);
                metadata.put("systemPromptBytes", utf8Bytes(requestPayload.systemPrompt()));
                metadata.put("userPromptBytes", utf8Bytes(requestPayload.userPrompt()));
                String url = chatCompletionsUrl();
                log.info(
                        "LLM report request. url={}, model={}, attempt={}/{}, mode={}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                        url,
                        model,
                        attemptIndex + 1,
                        attempts.size(),
                        attempt.mode(),
                        requestBodyBytes,
                        utf8Bytes(requestPayload.systemPrompt()),
                        utf8Bytes(requestPayload.userPrompt())
                );

                HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                        .uri(URI.create(url))
                        .version(HttpClient.Version.HTTP_1_1)
                        .timeout(timeout)
                        .header("Accept", "application/json")
                        .header("Content-Type", "application/json; charset=utf-8")
                        .POST(HttpRequest.BodyPublishers.ofByteArray(requestBody.getBytes(StandardCharsets.UTF_8)));

                if (hasText(apiKey)) {
                    requestBuilder.header("Authorization", "Bearer " + apiKey);
                }

                Instant requestSendStartedAt = Instant.now();
                metadata.put("requestSendStartedAt", requestSendStartedAt.toString());
                log.info(
                        "LLM report request send started. url={}, model={}, attempt={}/{}, mode={}, startedAt={}",
                        url,
                        model,
                        attemptIndex + 1,
                        attempts.size(),
                        attempt.mode(),
                        requestSendStartedAt
                );
                HttpResponse<String> response = sendRequest(requestBuilder.build());
                Instant responseReceivedAt = Instant.now();
                metadata.put("responseReceivedAt", responseReceivedAt.toString());
                metadata.put("llmHttpElapsedMs", elapsedMs(requestSendStartedAt, responseReceivedAt));
                responseUsage = usage(response.body());
                metadata.put("httpStatus", response.statusCode());
                metadata.put("responseBodyBytes", utf8Bytes(response.body()));
                putIfText(metadata, "finishReason", finishReason(response.body()));
                log.info(
                        "LLM report response received. status={}, startedAt={}, receivedAt={}, elapsedMs={}, responseBodyBytes={}, usage={}",
                        response.statusCode(),
                        requestSendStartedAt,
                        responseReceivedAt,
                        elapsedMs(requestSendStartedAt, responseReceivedAt),
                        utf8Bytes(response.body()),
                        usageSummary(response.body())
                );

                if (response.statusCode() < 200 || response.statusCode() >= 300) {
                    log.warn("LLM report request failed. status={}, body={}", response.statusCode(), truncate(response.body()));
                    putIfText(metadata, "responsePreview", truncate(response.body()));
                    traceLangfuse(
                            session,
                            payload,
                            null,
                            responseUsage,
                            requestBodyBytes,
                            attemptStartedAt,
                            Instant.now(),
                            false,
                            statusKind(response.statusCode(), response.body()),
                            metadata
                    );
                    if (attempt.retryOnFailure()
                            && (isRetryableStatus(response.statusCode()) || isContextLengthError(response.body()))) {
                        continue;
                    }
                    return Optional.empty();
                }

                String finishReason = finishReason(response.body());
                if ("length".equals(finishReason)) {
                    putIfText(metadata, "statusReason", "length_finish");
                    traceLangfuse(
                            session,
                            payload,
                            null,
                            responseUsage,
                            requestBodyBytes,
                            attemptStartedAt,
                            Instant.now(),
                            false,
                            "length_finish",
                            metadata
                    );
                    if (attempt.retryOnFailure()) {
                        continue;
                    }
                    return Optional.empty();
                }

                String content = extractMessageContent(response.body());
                metadata.put("contentBytes", utf8Bytes(content));
                putIfText(metadata, "rawOutputPreview", truncate(content));
                log.info("LLM report message content. contentBytes={}", utf8Bytes(content));
                AiSessionReportResponse report = parseReportContent(content, fallbackFacts);
                traceLangfuse(
                        session,
                        payload,
                        report,
                        responseUsage,
                        requestBodyBytes,
                        attemptStartedAt,
                        Instant.now(),
                        true,
                        null,
                        metadata
                );
                return Optional.of(report);
            } catch (InterruptedException exception) {
                Thread.currentThread().interrupt();
                log.warn("LLM report request interrupted.", exception);
                putIfText(metadata, "exceptionClass", exception.getClass().getSimpleName());
                putIfText(metadata, "exceptionMessage", truncate(exception.getMessage()));
                traceLangfuse(
                        session,
                        payload,
                        null,
                        responseUsage,
                        requestBodyBytes,
                        attemptStartedAt,
                        Instant.now(),
                        false,
                        "interrupted",
                        metadata
                );
                return Optional.empty();
            } catch (IllegalArgumentException | JsonProcessingException exception) {
                log.warn(
                        "LLM report request failed. attempt={}/{}, mode={}",
                        attemptIndex + 1,
                        attempts.size(),
                        attempt.mode(),
                        exception
                );
                putIfText(metadata, "exceptionClass", exception.getClass().getSimpleName());
                putIfText(metadata, "exceptionMessage", truncate(exception.getMessage()));
                traceLangfuse(
                        session,
                        payload,
                        null,
                        responseUsage,
                        requestBodyBytes,
                        attemptStartedAt,
                        Instant.now(),
                        false,
                        exception.getClass().getSimpleName(),
                        metadata
                );
                return Optional.empty();
            } catch (IOException exception) {
                log.warn(
                        "LLM report request failed. attempt={}/{}, mode={}",
                        attemptIndex + 1,
                        attempts.size(),
                        attempt.mode(),
                        exception
                );
                putIfText(metadata, "exceptionClass", exception.getClass().getSimpleName());
                putIfText(metadata, "exceptionMessage", truncate(exception.getMessage()));
                traceLangfuse(
                        session,
                        payload,
                        null,
                        responseUsage,
                        requestBodyBytes,
                        attemptStartedAt,
                        Instant.now(),
                        false,
                        exception.getClass().getSimpleName(),
                        metadata
                );
                if (attempt.retryOnFailure()) {
                    continue;
                }
                return Optional.empty();
            }
        }
        return Optional.empty();
    }

    public String modelProvider() {
        return "gpu-llm";
    }

    public String modelName() {
        return model;
    }

    private Map<String, Object> reportPayload(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            List<String> fallbackFacts
    ) {
        return reportPayload(
                session,
                gameMetrics,
                attentionSummary,
                attentionQuality,
                fallbackFacts,
                gameMetricLimit,
                factLimit,
                false
        );
    }

    private Map<String, Object> reportPayload(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            List<String> fallbackFacts,
            int metricLimit,
            int factLimit,
            boolean compact
    ) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", compact ? compactSessionPayload(session) : session);
        payload.put("gameMetricSummary", gameMetricSummary(gameMetrics));
        payload.put("gameMetrics", compactGameMetrics(gameMetrics, metricLimit, compact));
        payload.put("attentionSummary", attentionSummary.orElse(null));
        payload.put("attentionQuality", attentionQuality);
        payload.put("facts", limitedStrings(fallbackFacts, factLimit));
        payload.put("compressionPolicy", Map.of(
                "rawGameMetricCount", gameMetrics == null ? 0 : gameMetrics.size(),
                "includedGameMetricLimit", metricLimit,
                "includedFactLimit", factLimit,
                "compact", compact,
                "selection", "weakest, strongest, highest too-fast wrong, slowest average duration, then original order"
        ));
        return payload;
    }

    private Map<String, Object> compactSessionPayload(SessionRecord session) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("trainingSessionId", session.trainingSessionId());
        payload.put("childId", session.childId());
        payload.put("childName", session.childName());
        payload.put("measuredAt", session.measuredAt());
        return payload;
    }

    private Map<String, Object> gameMetricSummary(List<GameMetricRecord> gameMetrics) {
        List<GameMetricRecord> metrics = gameMetrics == null ? List.of() : gameMetrics;
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("gameMetricCount", metrics.size());
        summary.put("problemCount", metrics.stream()
                .map(GameMetricRecord::problemCount)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum());
        summary.put("avgAccuracy", average(metrics.stream().map(GameMetricRecord::accuracy).toList()));
        summary.put("avgDurationMs", average(metrics.stream().map(GameMetricRecord::avgDurationMs).toList()));
        summary.put("tooFastWrongCount", metrics.stream()
                .map(GameMetricRecord::tooFastWrongCount)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum());
        summary.put("domains", domainSummaries(metrics));
        return summary;
    }

    private List<LlmAttemptConfig> attemptConfigs() {
        return List.of(
                new LlmAttemptConfig("full", gameMetricLimit, factLimit, maxTokens, false, true),
                new LlmAttemptConfig(
                        "compact_retry",
                        Math.min(gameMetricLimit, COMPACT_RETRY_GAME_METRIC_LIMIT),
                        Math.min(factLimit, COMPACT_RETRY_FACT_LIMIT),
                        Math.min(maxTokens, COMPACT_RETRY_MAX_TOKENS),
                        true,
                        false
                )
        );
    }

    private Map<String, Object> attemptMetadata(
            LlmAttemptConfig attempt,
            int attemptNumber,
            int totalAttempts
    ) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("attempt", attemptNumber);
        metadata.put("totalAttempts", totalAttempts);
        metadata.put("payloadMode", attempt.mode());
        metadata.put("compactPayload", attempt.compact());
        metadata.put("attemptGameMetricLimit", attempt.gameMetricLimit());
        metadata.put("attemptFactLimit", attempt.factLimit());
        metadata.put("attemptMaxTokens", attempt.maxTokens());
        return metadata;
    }

    private List<Map<String, Object>> compactGameMetrics(
            List<GameMetricRecord> gameMetrics,
            int metricLimit,
            boolean compact
    ) {
        if (gameMetrics == null || gameMetrics.isEmpty()) {
            return List.of();
        }
        List<GameMetricRecord> selected = representativeMetrics(gameMetrics, metricLimit);
        return selected.stream()
                .map(metric -> compact ? compactGameMetricPayload(metric) : gameMetricPayload(metric))
                .toList();
    }

    private List<GameMetricRecord> representativeMetrics(List<GameMetricRecord> metrics, int metricLimit) {
        if (metrics.size() <= metricLimit) {
            return List.copyOf(metrics);
        }

        List<GameMetricRecord> selected = new ArrayList<>();
        addCandidate(selected, metrics.stream()
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy))
                .orElse(null));
        addCandidate(selected, metrics.stream()
                .filter(metric -> metric.accuracy() != null)
                .max(Comparator.comparingDouble(GameMetricRecord::accuracy))
                .orElse(null));
        addCandidate(selected, metrics.stream()
                .filter(metric -> metric.tooFastWrongCount() != null)
                .max(Comparator.comparingInt(GameMetricRecord::tooFastWrongCount))
                .orElse(null));
        addCandidate(selected, metrics.stream()
                .filter(metric -> metric.avgDurationMs() != null)
                .max(Comparator.comparingDouble(GameMetricRecord::avgDurationMs))
                .orElse(null));

        for (GameMetricRecord metric : metrics) {
            if (selected.size() >= metricLimit) {
                break;
            }
            addCandidate(selected, metric);
        }
        return List.copyOf(selected);
    }

    private void addCandidate(List<GameMetricRecord> selected, GameMetricRecord candidate) {
        if (candidate != null && selected.stream().noneMatch(existing -> sameMetric(existing, candidate))) {
            selected.add(candidate);
        }
    }

    private boolean sameMetric(GameMetricRecord left, GameMetricRecord right) {
        if (left.sessionGameId() != null && right.sessionGameId() != null) {
            return left.sessionGameId().equals(right.sessionGameId());
        }
        return left.equals(right);
    }

    private Map<String, Object> gameMetricPayload(GameMetricRecord metric) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("domainCode", metric.domainCode());
        payload.put("domainName", metric.domainName());
        payload.put("gameCode", metric.gameCode());
        payload.put("gameName", metric.gameName());
        payload.put("sessionGameId", metric.sessionGameId());
        payload.put("domainId", metric.domainId());
        payload.put("gameId", metric.gameId());
        payload.put("problemCount", metric.problemCount());
        payload.put("accuracy", metric.accuracy());
        payload.put("avgDurationMs", metric.avgDurationMs());
        payload.put("avgDurationSeconds", metric.avgDurationMs() == null ? null : metric.avgDurationMs() / 1000.0);
        payload.put("answerChangeCount", metric.answerChangeCount());
        payload.put("tooFastWrongCount", metric.tooFastWrongCount());
        payload.put("difficultyLevel", metric.difficultyLevel());
        payload.put("correctCount", metric.correctCount());
        payload.put("wrongCount", metric.wrongCount());
        payload.put("avgFocusScore", metric.avgFocusScore());
        payload.put("focusedRatio", metric.focusedRatio());
        payload.put("awayRatio", metric.awayRatio());
        payload.put("drowsyRatio", metric.drowsyRatio());
        return payload;
    }

    private Map<String, Object> compactGameMetricPayload(GameMetricRecord metric) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("sessionGameId", metric.sessionGameId());
        payload.put("domainName", metric.domainName());
        payload.put("gameName", metric.gameName());
        payload.put("difficultyLevel", metric.difficultyLevel());
        payload.put("problemCount", metric.problemCount());
        payload.put("correctCount", metric.correctCount());
        payload.put("wrongCount", metric.wrongCount());
        payload.put("accuracy", metric.accuracy());
        payload.put("avgDurationSeconds", metric.avgDurationMs() == null ? null : metric.avgDurationMs() / 1000.0);
        payload.put("answerChangeCount", metric.answerChangeCount());
        payload.put("tooFastWrongCount", metric.tooFastWrongCount());
        payload.put("focusedRatio", metric.focusedRatio());
        payload.put("awayRatio", metric.awayRatio());
        return payload;
    }

    private List<Map<String, Object>> domainSummaries(List<GameMetricRecord> metrics) {
        Map<String, List<GameMetricRecord>> byDomain = new LinkedHashMap<>();
        for (GameMetricRecord metric : metrics) {
            String key = hasText(metric.domainName()) ? metric.domainName() : safe(metric.domainCode());
            byDomain.computeIfAbsent(key, ignored -> new ArrayList<>()).add(metric);
        }

        return byDomain.entrySet().stream()
                .map(entry -> {
                    List<GameMetricRecord> domainMetrics = entry.getValue();
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("domainName", entry.getKey());
                    item.put("gameMetricCount", domainMetrics.size());
                    item.put("problemCount", domainMetrics.stream()
                            .map(GameMetricRecord::problemCount)
                            .filter(value -> value != null)
                            .mapToInt(Integer::intValue)
                            .sum());
                    item.put("avgAccuracy", average(domainMetrics.stream().map(GameMetricRecord::accuracy).toList()));
                    item.put("avgDurationMs", average(domainMetrics.stream().map(GameMetricRecord::avgDurationMs).toList()));
                    item.put("tooFastWrongCount", domainMetrics.stream()
                            .map(GameMetricRecord::tooFastWrongCount)
                            .filter(value -> value != null)
                            .mapToInt(Integer::intValue)
                            .sum());
                    return item;
                })
                .toList();
    }

    private Double average(List<Double> values) {
        List<Double> validValues = values.stream()
                .filter(value -> value != null && Double.isFinite(value))
                .toList();
        if (validValues.isEmpty()) {
            return null;
        }
        return validValues.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
    }

    private List<String> limitedStrings(List<String> values, int limit) {
        if (values == null || values.isEmpty()) {
            return List.of();
        }
        return values.stream()
                .filter(this::hasText)
                .limit(limit)
                .toList();
    }

    private LlmRequestPayload buildRequestPayload(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            List<String> fallbackFacts
    ) throws JsonProcessingException {
        Map<String, Object> payload = reportPayload(
                session,
                gameMetrics,
                attentionSummary,
                attentionQuality,
                fallbackFacts
        );
        return buildRequestPayload(payload, maxTokens);
    }

    private LlmRequestPayload buildRequestPayload(
            Map<String, Object> payload,
            int tokenBudget
    ) throws JsonProcessingException {
        String systemPrompt = strictReportSystemPrompt();
        String userPrompt = strictReportUserPrompt(payload);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_tokens", tokenBudget);
        body.put("response_format", Map.of("type", "json_object"));
        body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
        ));
        return new LlmRequestPayload(objectMapper.writeValueAsString(body), systemPrompt, userPrompt);
    }

    private String strictReportSystemPrompt() {
        return """
                /no_think
                You are an assistant that summarizes child training results for counselors.
                Write Korean text inside a single JSON object only.
                Do not include markdown, code fences, explanations, or thinking text.
                Do not diagnose medical conditions or invent facts.
                Use only the provided metrics and evidence.
                Never expose raw English JSON keys in user-facing text.
                Translate metric names before writing them:
                - answerChangeCount: 답변 변경 횟수
                - tooFastWrongCount: 빠른 오답 수
                - focusedRatio: 집중 유지 비율
                - awayRatio: 화면 이탈 비율
                - drowsyRatio: 졸림 비율
                - avgFocusScore: 평균 집중도
                - avgDurationMs or avgDurationSeconds: 평균 반응 시간
                Required JSON schema:
                {
                  "overallSummary": "one short Korean paragraph",
                  "strengths": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "repeatedMistakes": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "nextSessionSuggestion": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "cautions": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "gameAnalyses": [
                    {
                      "sessionGameId": 123,
                      "observation": "one concise game-specific observation",
                      "concern": "one concise concern or interpretation point",
                      "recommendation": "one concise next-step suggestion",
                      "evidence": "actual metrics from the input"
                    }
                  ],
                  "facts": ["observed evidence from input"]
                }
                """;
    }

    private String strictReportUserPrompt(Map<String, Object> payload) throws JsonProcessingException {
        return """
                Create a counselor support report from this JSON.
                Each array must contain 1 or 2 items.
                gameAnalyses should contain one item per included gameMetrics item.
                For each gameAnalyses item, mention what was notable in that game: accuracy, response time, answer changes, fast wrong answers, or attention signals.
                Keep every field concise.
                Evidence fields must quote actual numbers or observed facts.
                Do not copy raw metric keys such as answerChangeCount, focusedRatio, awayRatio, drowsyRatio, avgDurationMs, or tooFastWrongCount into any JSON value.
                Use Korean metric labels such as "답변 변경 횟수", "집중 유지 비율", "화면 이탈 비율", "평균 반응 시간", and "빠른 오답 수".
                Express response time in seconds using Korean "초", not "ms".
                Return JSON only.

                Input JSON:
                %s
                """.formatted(objectMapper.writeValueAsString(payload));
    }

    private void traceLangfuse(
            SessionRecord session,
            Map<String, Object> payload,
            AiSessionReportResponse report,
            Map<String, Object> usage,
            int requestBodyBytes,
            Instant startedAt,
            Instant endedAt,
            boolean success,
            String statusMessage
    ) {
        traceLangfuse(
                session,
                payload,
                report,
                usage,
                requestBodyBytes,
                startedAt,
                endedAt,
                success,
                statusMessage,
                Map.of()
        );
    }

    private void traceLangfuse(
            SessionRecord session,
            Map<String, Object> payload,
            AiSessionReportResponse report,
            Map<String, Object> usage,
            int requestBodyBytes,
            Instant startedAt,
            Instant endedAt,
            boolean success,
            String statusMessage,
            Map<String, Object> extraMetadata
    ) {
        Map<String, Object> modelParameters = new LinkedHashMap<>();
        modelParameters.put("temperature", temperature);
        modelParameters.put("max_tokens", maxTokens);

        Map<String, Object> inputSummary = new LinkedHashMap<>();
        inputSummary.put("trainingSessionId", session.trainingSessionId());
        inputSummary.put("childId", session.childId());
        inputSummary.put("gameMetricCount", ((List<?>) payload.getOrDefault("gameMetrics", List.of())).size());
        inputSummary.put("attentionSummaryIncluded", payload.get("attentionSummary") != null);
        inputSummary.put("requestBodyBytes", requestBodyBytes);

        Map<String, Object> outputSummary = new LinkedHashMap<>();
        outputSummary.put("success", success);
        outputSummary.put("overallSummaryChars", report == null || report.overallSummary() == null
                ? 0
                : report.overallSummary().length());
        outputSummary.put("strengthCount", report == null ? 0 : report.strengths().size());
        outputSummary.put("mistakeCount", report == null ? 0 : report.repeatedMistakes().size());
        outputSummary.put("suggestionCount", report == null ? 0 : report.nextSessionSuggestion().size());
        outputSummary.put("cautionCount", report == null ? 0 : report.cautions().size());

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("trainingSessionId", session.trainingSessionId());
        metadata.put("childId", session.childId());
        metadata.put("maxTokens", maxTokens);
        metadata.put("requestBodyBytes", requestBodyBytes);
        if (extraMetadata != null) {
            metadata.putAll(extraMetadata);
        }

        GenerationIds ids = langfuseTraceClient.traceGeneration(new GenerationTrace(
                null,
                null,
                "session-ai-report",
                "SESSION_REPORT",
                "spring-backend",
                session.childId() == null ? null : String.valueOf(session.childId()),
                session.trainingSessionId() == null ? null : String.valueOf(session.trainingSessionId()),
                model,
                modelParameters,
                payload,
                inputSummary,
                report,
                outputSummary,
                usage,
                metadata,
                startedAt,
                endedAt,
                success,
                statusMessage,
                reportScores(report, success, statusMessage)
        ));
        if (success && report != null) {
            llmJudgeClient.judgeGeneration(ids, "SESSION_REPORT", payload, report);
        }
    }

    private List<GenerationScore> reportScores(
            AiSessionReportResponse report,
            boolean success,
            String statusMessage
    ) {
        boolean contextLengthError = isContextLengthError(statusMessage);
        int evidenceCount = reportEvidenceCount(report);
        boolean medicalOverclaim = report != null && containsMedicalOverclaim(report);
        return List.of(
                booleanScore("schema_valid", success, statusMessage),
                booleanScore("fallback_used", !success, statusMessage),
                booleanScore("context_length_error", contextLengthError, statusMessage),
                numericScore("evidence_count", evidenceCount, "Report evidence and fact count"),
                booleanScore("medical_overclaim", medicalOverclaim, medicalOverclaim
                        ? "Potential diagnosis or cause-claim wording detected"
                        : "No risky diagnosis or cause-claim wording detected")
        );
    }

    private GenerationScore booleanScore(String name, boolean value, String comment) {
        return new GenerationScore(name, value ? 1.0 : 0.0, "BOOLEAN", comment);
    }

    private GenerationScore numericScore(String name, Number value, String comment) {
        return new GenerationScore(name, value == null ? 0.0 : value.doubleValue(), "NUMERIC", comment);
    }

    private int reportEvidenceCount(AiSessionReportResponse report) {
        if (report == null) {
            return 0;
        }
        return nonBlankCount(report.facts())
                + evidenceCount(report.strengths())
                + evidenceCount(report.repeatedMistakes())
                + evidenceCount(report.nextSessionSuggestion())
                + evidenceCount(report.cautions());
    }

    private int evidenceCount(List<AiReportItemResponse> items) {
        if (items == null) {
            return 0;
        }
        return (int) items.stream()
                .map(AiReportItemResponse::evidence)
                .filter(this::hasText)
                .count();
    }

    private int nonBlankCount(List<String> values) {
        if (values == null) {
            return 0;
        }
        return (int) values.stream()
                .filter(this::hasText)
                .count();
    }

    private boolean containsMedicalOverclaim(AiSessionReportResponse report) {
        String text = String.join(" ",
                safe(report.overallSummary()),
                joinedItems(report.strengths()),
                joinedItems(report.repeatedMistakes()),
                joinedItems(report.nextSessionSuggestion()),
                joinedItems(report.cautions()),
                String.join(" ", report.facts() == null ? List.of() : report.facts())
        );
        return containsRiskyClaim(text);
    }

    private String joinedItems(List<AiReportItemResponse> items) {
        if (items == null) {
            return "";
        }
        return String.join(" ", items.stream()
                .map(item -> "%s %s %s".formatted(
                        safe(item.title()),
                        safe(item.detail()),
                        safe(item.evidence())))
                .toList());
    }

    private boolean containsRiskyClaim(String value) {
        if (!hasText(value)) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("adhd")
                || value.contains("자폐")
                || value.contains("지적장애")
                || value.contains("발달장애")
                || value.contains("충동성")
                || value.contains("치료가 필요")
                || value.contains("진단")
                || value.contains("병명")
                || value.contains("원인입니다")
                || value.contains("때문입니다");
    }

    private String safe(String value) {
        return value == null ? "" : value;
    }

    private ObjectMapper llmObjectMapper(ObjectMapper objectMapper) {
        return objectMapper.copy()
                .registerModule(new JavaTimeModule())
                .findAndRegisterModules()
                .disable(SerializationFeature.WRITE_DATES_AS_TIMESTAMPS);
    }

    private String extractMessageContent(String responseBody) throws JsonProcessingException {
        JsonNode root = objectMapper.readTree(responseBody);
        JsonNode content = root.path("choices").path(0).path("message").path("content");
        if (!content.isTextual() || content.asText().isBlank()) {
            throw new IllegalArgumentException("LLM response content is empty.");
        }
        return content.asText();
    }

    private HttpResponse<String> sendRequest(HttpRequest request) throws IOException, InterruptedException {
        try {
            return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        } catch (IOException exception) {
            log.debug("LLM report request transport failed once. Retrying.", exception);
            return httpClient.send(request, HttpResponse.BodyHandlers.ofString());
        }
    }

    private AiSessionReportResponse parseReportContent(
            String content,
            List<String> fallbackFacts
    ) throws JsonProcessingException {
        String jsonContent;
        try {
            jsonContent = extractJsonObject(content);
        } catch (IllegalArgumentException exception) {
            log.warn("LLM report content did not contain JSON. content={}", truncate(content));
            throw exception;
        }
        JsonNode root = objectMapper.readTree(jsonContent);
        String overallSummary = text(root, "overallSummary");
        if (!hasText(overallSummary)) {
            throw new IllegalArgumentException("LLM report overallSummary is empty.");
        }

        List<AiReportItemResponse> strengths = items(firstArray(
                root,
                "strengths",
                "overallStrengths",
                "strengthPoints"
        ));
        List<AiReportItemResponse> repeatedMistakes = items(firstArray(
                root,
                "repeatedMistakes",
                "repeated_mistakes",
                "weaknesses",
                "overallWeaknesses",
                "weaknessPoints"
        ));
        List<AiReportItemResponse> nextSessionSuggestion = items(firstArray(
                root,
                "nextSessionSuggestion",
                "nextSessionSuggestions",
                "next_session_suggestion",
                "recommendations",
                "recommendation",
                "suggestions"
        ));
        List<AiReportItemResponse> cautions = items(firstArray(
                root,
                "cautions",
                "caution",
                "warnings",
                "riskNotes"
        ));

        if (strengths.isEmpty()
                || repeatedMistakes.isEmpty()
                || nextSessionSuggestion.isEmpty()
                || cautions.isEmpty()) {
            log.warn(
                    "LLM report is missing required item arrays. strengths={}, repeatedMistakes={}, nextSessionSuggestion={}, cautions={}, fields={}, content={}",
                    strengths.size(),
                    repeatedMistakes.size(),
                    nextSessionSuggestion.size(),
                    cautions.size(),
                    fieldNames(root),
                    truncate(jsonContent)
            );
            throw new IllegalArgumentException(
                    "LLM report is missing required item arrays. strengths=%d, repeatedMistakes=%d, nextSessionSuggestion=%d, cautions=%d"
                            .formatted(strengths.size(), repeatedMistakes.size(), nextSessionSuggestion.size(), cautions.size())
            );
        }

        return new AiSessionReportResponse(
                sanitizeUserText(overallSummary),
                sanitizeItems(strengths),
                sanitizeItems(repeatedMistakes),
                sanitizeItems(nextSessionSuggestion),
                sanitizeItems(cautions),
                strings(root.path("facts"), fallbackFacts).stream().map(this::sanitizeUserText).toList(),
                "live_llm",
                sanitizeGameAnalyses(gameAnalyses(root.path("gameAnalyses")))
        );
    }

    private List<AiReportItemResponse> sanitizeItems(List<AiReportItemResponse> items) {
        if (items == null) {
            return List.of();
        }
        return items.stream()
                .map(item -> new AiReportItemResponse(
                        sanitizeUserText(item.title()),
                        sanitizeUserText(item.detail()),
                        sanitizeUserText(item.evidence())
                ))
                .toList();
    }

    private List<GameAnalysisResponse> sanitizeGameAnalyses(List<GameAnalysisResponse> gameAnalyses) {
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
                        sanitizeUserText(item.observation()),
                        sanitizeUserText(item.concern()),
                        sanitizeUserText(item.recommendation()),
                        sanitizeUserText(item.evidence())
                ))
                .toList();
    }

    private String sanitizeUserText(String value) {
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
                .replace("확인되지 않음이므로", "확인되지 않아")
                .replace("확인되지 않음으로", "확인되지 않아")
                .replace("확인되지 않음입니다", "확인되지 않습니다");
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

    private String percentRatio(double ratio) {
        return String.format(java.util.Locale.ROOT, "%.1f%%", ratio * 100.0);
    }

    private List<GameAnalysisResponse> gameAnalyses(JsonNode node) {
        if (!node.isArray()) {
            return List.of();
        }

        List<GameAnalysisResponse> analyses = new ArrayList<>();
        for (JsonNode item : node) {
            long sessionGameId = item.path("sessionGameId").asLong(0);
            String observation = text(item, "observation");
            String concern = text(item, "concern");
            String recommendation = text(item, "recommendation");
            String evidence = text(item, "evidence");
            if (sessionGameId <= 0 || (!hasText(observation) && !hasText(concern) && !hasText(recommendation))) {
                continue;
            }
            analyses.add(new GameAnalysisResponse(
                    sessionGameId,
                    null,
                    null,
                    null,
                    null,
                    null,
                    null,
                    0,
                    0,
                    null,
                    null,
                    0,
                    0,
                    null,
                    null,
                    null,
                    null,
                    observation,
                    concern,
                    recommendation,
                    evidence
            ));
        }
        return List.copyOf(analyses);
    }

    private List<AiReportItemResponse> items(JsonNode node) {
        if (!node.isArray()) {
            return List.of();
        }

        List<AiReportItemResponse> items = new ArrayList<>();
        for (JsonNode item : node) {
            if (item.isTextual() && hasText(item.asText())) {
                items.add(new AiReportItemResponse(
                        item.asText(),
                        item.asText(),
                        "제공된 지표를 근거로 생성됨"
                ));
                continue;
            }
            String title = text(item, "title");
            String detail = text(item, "detail");
            String evidence = text(item, "evidence");
            if (hasText(title) || hasText(detail)) {
            items.add(new AiReportItemResponse(
                    hasText(title) ? title : "분석 항목",
                    hasText(detail) ? detail : "추가 설명이 충분히 생성되지 않았습니다.",
                    hasText(evidence) ? evidence : "제공된 지표를 근거로 생성됨"
            ));
            }
        }
        return List.copyOf(items);
    }

    private JsonNode firstArray(JsonNode root, String... fields) {
        for (String field : fields) {
            JsonNode value = root.path(field);
            if (value.isArray()) {
                return value;
            }
        }
        return objectMapper.createArrayNode();
    }

    private List<String> fieldNames(JsonNode root) {
        List<String> names = new ArrayList<>();
        root.fieldNames().forEachRemaining(names::add);
        return names;
    }

    private List<String> strings(JsonNode node, List<String> fallback) {
        if (!node.isArray()) {
            return fallback;
        }

        List<String> values = new ArrayList<>();
        for (JsonNode item : node) {
            if (item.isTextual() && hasText(item.asText())) {
                values.add(item.asText());
            }
        }
        return values.isEmpty() ? fallback : List.copyOf(values);
    }

    private Map<String, Object> usage(String responseBody) {
        if (!hasText(responseBody)) {
            return Map.of();
        }
        try {
            JsonNode usage = objectMapper.readTree(responseBody).path("usage");
            if (!usage.isObject()) {
                return Map.of();
            }
            Map<String, Object> payload = new LinkedHashMap<>();
            usage.fields().forEachRemaining(entry -> {
                JsonNode value = entry.getValue();
                if (value.isNumber()) {
                    payload.put(entry.getKey(), value.numberValue());
                }
            });
            return payload;
        } catch (JsonProcessingException exception) {
            return Map.of();
        }
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isTextual() ? value.asText() : "";
    }

    private String extractJsonObject(String content) {
        String text = content
                .replaceFirst("(?is)<think>.*?</think>", "")
                .replaceFirst("(?is)^```\\s*json\\s*", "")
                .replaceFirst("(?is)^```\\s*", "")
                .replaceFirst("(?is)```$", "")
                .trim();

        int start = text.indexOf('{');
        if (start < 0) {
            throw new IllegalArgumentException("LLM report JSON object was not found.");
        }

        boolean inString = false;
        boolean escaped = false;
        int depth = 0;
        for (int index = start; index < text.length(); index++) {
            char current = text.charAt(index);
            if (escaped) {
                escaped = false;
                continue;
            }
            if (current == '\\') {
                escaped = true;
                continue;
            }
            if (current == '"') {
                inString = !inString;
                continue;
            }
            if (inString) {
                continue;
            }
            if (current == '{') {
                depth++;
            } else if (current == '}') {
                depth--;
                if (depth == 0) {
                    return text.substring(start, index + 1);
                }
            }
        }

        throw new IllegalArgumentException("LLM report JSON object was not closed.");
    }

    private String chatCompletionsUrl() {
        String normalized = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        return normalized + "/chat/completions";
    }

    private String normalizeBaseUrl(String value) {
        if (value == null) {
            return "";
        }
        String normalized = value.trim();
        if (normalized.isBlank()) {
            return "";
        }
        if (!normalized.startsWith("http://") && !normalized.startsWith("https://")) {
            return "http://" + normalized;
        }
        return normalized;
    }

    private String truncate(String value) {
        if (value == null || value.length() <= 500) {
            return value;
        }
        return value.substring(0, 500) + "...";
    }

    private int utf8Bytes(String value) {
        return value == null ? 0 : value.getBytes(StandardCharsets.UTF_8).length;
    }

    private long elapsedMs(Instant startedAt, Instant endedAt) {
        return Duration.between(startedAt, endedAt).toMillis();
    }

    private String usageSummary(String responseBody) {
        if (!hasText(responseBody)) {
            return "none";
        }
        try {
            JsonNode usage = objectMapper.readTree(responseBody).path("usage");
            if (usage.isMissingNode() || usage.isNull()) {
                return "none";
            }
            return "promptTokens=%s, completionTokens=%s, totalTokens=%s".formatted(
                    tokenValue(usage, "prompt_tokens"),
                    tokenValue(usage, "completion_tokens"),
                    tokenValue(usage, "total_tokens")
            );
        } catch (JsonProcessingException exception) {
            return "unreadable";
        }
    }

    private String tokenValue(JsonNode usage, String field) {
        JsonNode value = usage.path(field);
        return value.isNumber() ? value.asText() : "unknown";
    }

    private String finishReason(String responseBody) {
        if (!hasText(responseBody)) {
            return null;
        }
        try {
            JsonNode finishReason = objectMapper.readTree(responseBody)
                    .path("choices")
                    .path(0)
                    .path("finish_reason");
            return finishReason.isTextual() ? finishReason.asText() : null;
        } catch (JsonProcessingException exception) {
            return null;
        }
    }

    private String statusKind(int statusCode, String responseBody) {
        if (isContextLengthError(responseBody)) {
            return "http_" + statusCode + "_context_length";
        }
        return "http_" + statusCode;
    }

    private boolean isContextLengthError(String value) {
        if (value == null) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("maximum context length")
                || normalized.contains("context length")
                || normalized.contains("context_length")
                || normalized.contains("input_tokens");
    }

    private boolean isRetryableStatus(int statusCode) {
        return statusCode == 429 || statusCode == 502 || statusCode == 503 || statusCode == 504;
    }

    private void putIfText(Map<String, Object> payload, String key, String value) {
        if (hasText(value)) {
            payload.put(key, value);
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private record LlmRequestPayload(
            String body,
            String systemPrompt,
            String userPrompt
    ) {
    }

    private record LlmAttemptConfig(
            String mode,
            int gameMetricLimit,
            int factLimit,
            int maxTokens,
            boolean compact,
            boolean retryOnFailure
    ) {
    }
}
