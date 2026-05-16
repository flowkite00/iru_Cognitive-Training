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
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiLlmReportClient {

    private static final Logger log = LoggerFactory.getLogger(AiLlmReportClient.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean enabled;
    private final String baseUrl;
    private final String apiKey;
    private final String model;
    private final Duration timeout;
    private final double temperature;
    private final int maxTokens;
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
            @Value("${ai.llm.max-tokens:900}") int maxTokens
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
        Map<String, Object> payload = reportPayload(
                session,
                gameMetrics,
                attentionSummary,
                attentionQuality,
                fallbackFacts
        );
        try {
            LlmRequestPayload requestPayload = buildRequestPayload(
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality,
                    fallbackFacts
            );
            String requestBody = requestPayload.body();
            int requestBodyBytes = utf8Bytes(requestBody);
            String url = chatCompletionsUrl();
            log.info(
                    "LLM report request. url={}, model={}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                    url,
                    model,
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

            HttpResponse<String> response = sendRequest(requestBuilder.build());
            log.info(
                    "LLM report response. status={}, responseBodyBytes={}, usage={}",
                    response.statusCode(),
                    utf8Bytes(response.body()),
                    usageSummary(response.body())
            );

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("LLM report request failed. status={}, body={}", response.statusCode(), truncate(response.body()));
                traceLangfuse(
                        session,
                        payload,
                        null,
                        usage(response.body()),
                        requestBodyBytes,
                        startedAt,
                        Instant.now(),
                        false,
                        statusKind(response.statusCode(), response.body())
                );
                return Optional.empty();
            }

            String content = extractMessageContent(response.body());
            log.info("LLM report message content. contentBytes={}", utf8Bytes(content));
            AiSessionReportResponse report = parseReportContent(content, fallbackFacts);
            traceLangfuse(
                    session,
                    payload,
                    report,
                    usage(response.body()),
                    requestBodyBytes,
                    startedAt,
                    Instant.now(),
                    true,
                    null
            );
            return Optional.of(report);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            log.warn("LLM report request interrupted.", exception);
            traceLangfuse(
                    session,
                    payload,
                    null,
                    Map.of(),
                    0,
                    startedAt,
                    Instant.now(),
                    false,
                    "interrupted"
            );
            return Optional.empty();
        } catch (IllegalArgumentException | IOException exception) {
            log.warn("LLM report request failed.", exception);
            traceLangfuse(
                    session,
                    payload,
                    null,
                    Map.of(),
                    0,
                    startedAt,
                    Instant.now(),
                    false,
                    exception.getClass().getSimpleName()
            );
            return Optional.empty();
        }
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
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", session);
        payload.put("gameMetrics", gameMetrics);
        payload.put("attentionSummary", attentionSummary.orElse(null));
        payload.put("attentionQuality", attentionQuality);
        payload.put("facts", fallbackFacts);
        return payload;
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
        String systemPrompt = strictReportSystemPrompt();
        String userPrompt = strictReportUserPrompt(payload);
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_tokens", maxTokens);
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
                Required JSON schema:
                {
                  "overallSummary": "one short Korean paragraph",
                  "strengths": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "repeatedMistakes": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "nextSessionSuggestion": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "cautions": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "facts": ["observed evidence from input"]
                }
                """;
    }

    private String strictReportUserPrompt(Map<String, Object> payload) throws JsonProcessingException {
        return """
                Create a counselor support report from this JSON.
                Each array must contain 1 or 2 items.
                Keep every field concise.
                Evidence fields must quote actual numbers or observed facts.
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
                overallSummary,
                strengths,
                repeatedMistakes,
                nextSessionSuggestion,
                cautions,
                strings(root.path("facts"), fallbackFacts),
                "live_llm",
                List.of()
        );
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
                        "LLM generated from provided facts"
                ));
                continue;
            }
            String title = text(item, "title");
            String detail = text(item, "detail");
            String evidence = text(item, "evidence");
            if (hasText(title) || hasText(detail)) {
                items.add(new AiReportItemResponse(
                        hasText(title) ? title : "analysis item",
                        hasText(detail) ? detail : "No additional detail was generated.",
                        hasText(evidence) ? evidence : "LLM generated from provided facts"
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

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private record LlmRequestPayload(
            String body,
            String systemPrompt,
            String userPrompt
    ) {
    }
}
