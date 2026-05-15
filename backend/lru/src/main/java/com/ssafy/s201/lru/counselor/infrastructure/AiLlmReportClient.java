package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.fasterxml.jackson.databind.SerializationFeature;
import com.fasterxml.jackson.datatype.jsr310.JavaTimeModule;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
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

    public AiLlmReportClient(
            ObjectMapper objectMapper,
            @Value("${ai.llm.enabled:false}") boolean enabled,
            @Value("${ai.llm.base-url:http://54.180.105.199:8000/v1}") String baseUrl,
            @Value("${ai.llm.api-key:}") String apiKey,
            @Value("${ai.llm.model:lru-qwen3-4b-lora}") String model,
            @Value("${ai.llm.timeout-seconds:8}") long timeoutSeconds,
            @Value("${ai.llm.temperature:0.2}") double temperature,
            @Value("${ai.llm.max-tokens:900}") int maxTokens
    ) {
        this.objectMapper = llmObjectMapper(objectMapper);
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

        try {
            LlmRequestPayload requestPayload = buildRequestPayload(
                    session,
                    gameMetrics,
                    attentionSummary,
                    attentionQuality,
                    fallbackFacts
            );
            String requestBody = requestPayload.body();
            String url = chatCompletionsUrl();
            log.info(
                    "LLM report request. url={}, model={}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                    url,
                    model,
                    utf8Bytes(requestBody),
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
                return Optional.empty();
            }

            String content = extractMessageContent(response.body());
            log.info("LLM report message content. contentBytes={}", utf8Bytes(content));
            return Optional.of(parseReportContent(content, fallbackFacts));
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            log.warn("LLM report request interrupted.", exception);
            return Optional.empty();
        } catch (IllegalArgumentException | IOException exception) {
            log.warn("LLM report request failed.", exception);
            return Optional.empty();
        }
    }

    public String modelProvider() {
        return "gpu-llm";
    }

    public String modelName() {
        return model;
    }

    private LlmRequestPayload buildRequestPayload(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality,
            List<String> fallbackFacts
    ) throws JsonProcessingException {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", session);
        payload.put("gameMetrics", gameMetrics);
        payload.put("attentionSummary", attentionSummary.orElse(null));
        payload.put("attentionQuality", attentionQuality);
        payload.put("facts", fallbackFacts);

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

    private String reportSystemPrompt() {
        return """
                당신은 아동 훈련 결과를 상담사가 이해하기 쉽게 요약하는 보조 AI입니다.
                의료적 진단, 장애 추정, 확정적 평가는 하지 않습니다.
                입력으로 제공된 수치와 관찰 근거만 사용하고, 없는 사실을 만들지 않습니다.
                한국어로 짧고 구체적으로 작성합니다.
                반드시 JSON 객체 하나만 반환합니다.
                반환 스키마:
                {
                  "overallSummary": "한 문단 요약",
                  "strengths": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "repeatedMistakes": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "nextSessionSuggestion": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "cautions": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "facts": ["입력에서 확인한 근거"]
                }
                """;
    }

    private String reportUserPrompt(Map<String, Object> payload) throws JsonProcessingException {
        return """
                아래 JSON 데이터를 보고 상담 보조 리포트를 만드세요.
                각 배열은 1~2개 항목만 작성하세요.
                evidence에는 실제 수치나 관찰 근거를 짧게 넣으세요.
                주의집중 신뢰도가 낮으면 해석 주의 문구를 cautions에 포함하세요.

                입력 데이터:
                %s
                """.formatted(objectMapper.writeValueAsString(payload));
    }

    private String systemPrompt() {
        return """
                너는 아동 인지 훈련 결과를 상담사가 이해하기 쉽게 요약하는 보조 AI다.
                의료적 진단, 장애 판정, 확정적 평가를 하지 않는다.
                입력으로 제공된 수치와 사실만 근거로 사용하고 없는 사실을 만들지 않는다.
                한국어로 짧고 구체적으로 작성한다.
                반드시 JSON 객체 하나만 반환한다.
                반환 스키마:
                {
                  "overallSummary": "한 문단 요약",
                  "strengths": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "repeatedMistakes": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "nextSessionSuggestion": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "cautions": [{"title": "...", "detail": "...", "evidence": "..."}],
                  "facts": ["입력에서 확인한 근거"]
                }
                """;
    }

    private String userPrompt(Map<String, Object> payload) throws JsonProcessingException {
        return """
                아래 JSON 데이터를 보고 상담 보조 리포트를 만들어라.
                각 배열은 1~2개 항목만 작성한다.
                evidence에는 실제 수치나 관찰 근거를 짧게 넣는다.
                주의집중 신뢰도가 낮으면 해석 주의 문구를 cautions에 포함한다.

                입력 데이터:
                %s
                """.formatted(objectMapper.writeValueAsString(payload));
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
                        hasText(title) ? title : "분석 항목",
                        hasText(detail) ? detail : "추가 설명이 없습니다.",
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
