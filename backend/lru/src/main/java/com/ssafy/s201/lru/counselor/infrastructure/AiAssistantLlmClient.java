package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationTrace;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiAssistantLlmClient {

    private static final Logger log = LoggerFactory.getLogger(AiAssistantLlmClient.class);
    private static final int MIN_MAX_TOKENS = 256;
    private static final int CONTEXT_RETRY_MAX_TOKENS = 256;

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

    public AiAssistantLlmClient(
            ObjectMapper objectMapper,
            LangfuseTraceClient langfuseTraceClient,
            @Value("${ai.llm.enabled:false}") boolean enabled,
            @Value("${ai.llm.base-url:http://localhost:8000/v1}") String baseUrl,
            @Value("${ai.llm.api-key:}") String apiKey,
            @Value("${ai.llm.model:lru-qwen3-4b-lora}") String model,
            @Value("${ai.llm.timeout-seconds:8}") long timeoutSeconds,
            @Value("${ai.llm.temperature:0.2}") double temperature,
            @Value("${ai.llm.assistant.max-tokens:${ai.llm.max-tokens:512}}") int maxTokens
    ) {
        this.objectMapper = objectMapper;
        this.langfuseTraceClient = langfuseTraceClient;
        this.enabled = enabled;
        this.baseUrl = baseUrl;
        this.apiKey = apiKey;
        this.model = model;
        this.timeout = Duration.ofSeconds(Math.max(1, timeoutSeconds));
        this.temperature = temperature;
        this.maxTokens = Math.max(MIN_MAX_TOKENS, maxTokens);
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(this.timeout)
                .build();
    }

    public Optional<AssistantLlmAnswer> answer(String question, Map<String, Object> context) {
        if (!enabled || !hasText(baseUrl)) {
            return Optional.empty();
        }

        try {
            int retryTokens = Math.min(maxTokens, CONTEXT_RETRY_MAX_TOKENS);
            List<Integer> tokenAttempts = maxTokens > retryTokens
                    ? List.of(maxTokens, retryTokens)
                    : List.of(maxTokens);

            for (int index = 0; index < tokenAttempts.size(); index++) {
                LlmRequestResult result = requestAnswer(
                        question,
                        context,
                        tokenAttempts.get(index),
                        index + 1,
                        tokenAttempts.size()
                );
                if (result.answer().isPresent()) {
                    return result.answer();
                }
                if (!result.retryableContextLengthError()) {
                    return Optional.empty();
                }
            }
            return Optional.empty();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            log.warn("AI assistant request interrupted.", exception);
            return Optional.empty();
        } catch (IllegalArgumentException | IOException exception) {
            log.warn("AI assistant request failed.", exception);
            return Optional.empty();
        }
    }

    private LlmRequestResult requestAnswer(
            String question,
            Map<String, Object> context,
            int tokenBudget,
            int attempt,
            int totalAttempts
    ) throws IOException, InterruptedException {
        Instant startedAt = Instant.now();
        String systemPrompt = systemPrompt();
        String userPrompt = userPrompt(question, context);
        int systemPromptBytes = systemPrompt.getBytes(StandardCharsets.UTF_8).length;
        int userPromptBytes = userPrompt.getBytes(StandardCharsets.UTF_8).length;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_tokens", tokenBudget);
        body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
        ));
        String requestBody = objectMapper.writeValueAsString(body);
        int requestBodyBytes = requestBody.getBytes(StandardCharsets.UTF_8).length;
        String url = chatCompletionsUrl();
        log.info(
                "AI assistant request. url={}, model={}, maxTokens={}, attempt={}/{}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                url,
                model,
                tokenBudget,
                attempt,
                totalAttempts,
                requestBodyBytes,
                systemPromptBytes,
                userPromptBytes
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

        HttpResponse<String> response = httpClient.send(
                requestBuilder.build(),
                HttpResponse.BodyHandlers.ofString()
        );

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            boolean retryable = isContextLengthError(response.body()) && tokenBudget > CONTEXT_RETRY_MAX_TOKENS;
            Instant endedAt = Instant.now();
            log.warn(
                    "AI assistant request failed. status={}, maxTokens={}, retryableContextLengthError={}, body={}",
                    response.statusCode(),
                    tokenBudget,
                    retryable,
                    truncate(response.body())
            );
            traceLangfuse(
                    question,
                    context,
                    tokenBudget,
                    attempt,
                    totalAttempts,
                    requestBodyBytes,
                    systemPromptBytes,
                    userPromptBytes,
                    null,
                    List.of(),
                    usage(response.body()),
                    startedAt,
                    endedAt,
                    false,
                    statusKind(response.statusCode(), response.body())
            );
            return new LlmRequestResult(Optional.empty(), retryable);
        }

        String content = extractMessageContent(response.body());
        JsonNode root = parseAnswerContent(content);
        String answer = text(root, "answer");
        if (!hasText(answer)) {
            return new LlmRequestResult(Optional.empty(), false);
        }
        List<String> evidence = strings(root.path("evidence"));
        traceLangfuse(
                question,
                context,
                tokenBudget,
                attempt,
                totalAttempts,
                requestBodyBytes,
                systemPromptBytes,
                userPromptBytes,
                answer,
                evidence,
                usage(response.body()),
                startedAt,
                Instant.now(),
                true,
                null
        );
        return new LlmRequestResult(
                Optional.of(new AssistantLlmAnswer(answer, evidence)),
                false
        );
    }

    private void traceLangfuse(
            String question,
            Map<String, Object> context,
            int tokenBudget,
            int attempt,
            int totalAttempts,
            int requestBodyBytes,
            int systemPromptBytes,
            int userPromptBytes,
            String answer,
            List<String> evidence,
            Map<String, Object> usage,
            Instant startedAt,
            Instant endedAt,
            boolean success,
            String statusMessage
    ) {
        Map<String, Object> modelParameters = new LinkedHashMap<>();
        modelParameters.put("temperature", temperature);
        modelParameters.put("max_tokens", tokenBudget);

        Map<String, Object> input = new LinkedHashMap<>();
        input.put("question", question);
        input.put("context", context);

        Map<String, Object> inputSummary = new LinkedHashMap<>();
        inputSummary.put("questionChars", question == null ? 0 : question.length());
        inputSummary.put("contextType", context.get("contextType"));
        inputSummary.put("childId", childId(context));
        inputSummary.put("sessionCount", sessionCount(context));
        inputSummary.put("requestBodyBytes", requestBodyBytes);
        inputSummary.put("systemPromptBytes", systemPromptBytes);
        inputSummary.put("userPromptBytes", userPromptBytes);

        Map<String, Object> outputSummary = new LinkedHashMap<>();
        outputSummary.put("answerChars", answer == null ? 0 : answer.length());
        outputSummary.put("evidenceCount", evidence == null ? 0 : evidence.size());
        outputSummary.put("success", success);

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("contextType", context.get("contextType"));
        metadata.put("attempt", attempt);
        metadata.put("totalAttempts", totalAttempts);
        metadata.put("maxTokens", tokenBudget);
        metadata.put("requestBodyBytes", requestBodyBytes);
        metadata.put("systemPromptBytes", systemPromptBytes);
        metadata.put("userPromptBytes", userPromptBytes);

        langfuseTraceClient.traceGeneration(new GenerationTrace(
                null,
                null,
                "counselor-assistant",
                "COUNSELOR_ASSISTANT",
                "spring-backend",
                childId(context),
                sessionId(context),
                model,
                modelParameters,
                input,
                inputSummary,
                answer == null ? null : Map.of("answer", answer, "evidence", evidence == null ? List.of() : evidence),
                outputSummary,
                usage,
                metadata,
                startedAt,
                endedAt,
                success,
                statusMessage
        ));
    }

    private String systemPrompt() {
        return """
                You are an AI assistant for child training counselors.
                Answer in Korean.
                Use only the provided context. Do not invent diagnoses, labels, or unobserved facts.
                If the context is insufficient, say what is not confirmed.
                Return exactly one JSON object with this schema:
                {
                  "answer": "short Korean answer for the counselor",
                  "evidence": ["specific fact from the provided context"]
                }
                Do not use markdown or code fences.
                """;
    }

    private String userPrompt(String question, Map<String, Object> context) throws JsonProcessingException {
        return """
                Counselor question:
                %s

                Provided context JSON:
                %s
                """.formatted(question, objectMapper.writeValueAsString(context));
    }

    private String extractMessageContent(String responseBody) throws JsonProcessingException {
        JsonNode root = objectMapper.readTree(responseBody);
        JsonNode content = root.path("choices").path(0).path("message").path("content");
        if (!content.isTextual() || content.asText().isBlank()) {
            throw new IllegalArgumentException("LLM response content is empty.");
        }
        return content.asText();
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
            throw new IllegalArgumentException("LLM answer JSON object was not found.");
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

        throw new IllegalArgumentException("LLM answer JSON object was not closed.");
    }

    private JsonNode parseAnswerContent(String content) throws JsonProcessingException {
        try {
            return objectMapper.readTree(extractJsonObject(content));
        } catch (IllegalArgumentException exception) {
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("answer", content == null ? "" : content.strip());
            fallback.put("evidence", List.of());
            return objectMapper.valueToTree(fallback);
        }
    }

    private List<String> strings(JsonNode node) {
        if (!node.isArray()) {
            return List.of();
        }
        return java.util.stream.StreamSupport.stream(node.spliterator(), false)
                .filter(JsonNode::isTextual)
                .map(JsonNode::asText)
                .filter(this::hasText)
                .toList();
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

    private String childId(Map<String, Object> context) {
        Object child = context.get("child");
        if (child instanceof Map<?, ?> childMap) {
            Object childId = childMap.get("childId");
            return childId == null ? null : String.valueOf(childId);
        }
        return null;
    }

    private String sessionId(Map<String, Object> context) {
        Object sessions = context.get("sessions");
        if (sessions instanceof List<?> sessionList && !sessionList.isEmpty()) {
            Object session = sessionList.get(0);
            if (session instanceof Map<?, ?> sessionMap) {
                Object trainingSessionId = sessionMap.get("trainingSessionId");
                return trainingSessionId == null ? null : String.valueOf(trainingSessionId);
            }
        }
        return null;
    }

    private int sessionCount(Map<String, Object> context) {
        Object scope = context.get("scope");
        if (scope instanceof Map<?, ?> scopeMap) {
            Object count = scopeMap.get("sessionCount");
            if (count instanceof Number number) {
                return number.intValue();
            }
        }
        Object sessions = context.get("sessions");
        if (sessions instanceof List<?> sessionList) {
            return sessionList.size();
        }
        return 0;
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isTextual() ? value.asText() : "";
    }

    private String chatCompletionsUrl() {
        String normalized = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        return normalized + "/chat/completions";
    }

    private String truncate(String value) {
        if (value == null || value.length() <= 500) {
            return value;
        }
        return value.substring(0, 500) + "...";
    }

    private boolean isContextLengthError(String value) {
        if (value == null) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("maximum context length")
                || normalized.contains("context length")
                || normalized.contains("input_tokens");
    }

    private String statusKind(int statusCode, String responseBody) {
        if (isContextLengthError(responseBody)) {
            return "http_" + statusCode + "_context_length";
        }
        return "http_" + statusCode;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    public record AssistantLlmAnswer(
            String answer,
            List<String> evidence
    ) {
    }

    private record LlmRequestResult(
            Optional<AssistantLlmAnswer> answer,
            boolean retryableContextLengthError
    ) {
    }
}

