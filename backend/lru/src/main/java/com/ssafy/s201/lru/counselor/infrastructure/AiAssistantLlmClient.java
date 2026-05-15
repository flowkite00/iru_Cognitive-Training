package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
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

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean enabled;
    private final String baseUrl;
    private final String apiKey;
    private final String model;
    private final Duration timeout;
    private final double temperature;
    private final int maxTokens;

    public AiAssistantLlmClient(
            ObjectMapper objectMapper,
            @Value("${ai.llm.enabled:false}") boolean enabled,
            @Value("${ai.llm.base-url:http://localhost:8000/v1}") String baseUrl,
            @Value("${ai.llm.api-key:}") String apiKey,
            @Value("${ai.llm.model:lru-qwen3-4b-lora}") String model,
            @Value("${ai.llm.timeout-seconds:8}") long timeoutSeconds,
            @Value("${ai.llm.temperature:0.2}") double temperature,
            @Value("${ai.llm.assistant.max-tokens:${ai.llm.max-tokens:512}}") int maxTokens
    ) {
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.baseUrl = baseUrl;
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

    public Optional<AssistantLlmAnswer> answer(String question, Map<String, Object> context) {
        if (!enabled || !hasText(baseUrl)) {
            return Optional.empty();
        }

        try {
            String systemPrompt = systemPrompt();
            String userPrompt = userPrompt(question, context);
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("model", model);
            body.put("temperature", temperature);
            body.put("max_tokens", maxTokens);
            body.put("messages", List.of(
                    Map.of("role", "system", "content", systemPrompt),
                    Map.of("role", "user", "content", userPrompt)
            ));
            String requestBody = objectMapper.writeValueAsString(body);
            String url = chatCompletionsUrl();
            log.info(
                    "AI assistant request. url={}, model={}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                    url,
                    model,
                    utf8Bytes(requestBody),
                    utf8Bytes(systemPrompt),
                    utf8Bytes(userPrompt)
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
            log.info(
                    "AI assistant response. status={}, responseBodyBytes={}, usage={}",
                    response.statusCode(),
                    utf8Bytes(response.body()),
                    usageSummary(response.body())
            );

            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                log.warn("AI assistant request failed. status={}, body={}", response.statusCode(), truncate(response.body()));
                return Optional.empty();
            }

            String content = extractMessageContent(response.body());
            log.info("AI assistant message content. contentBytes={}", utf8Bytes(content));
            JsonNode root = parseAnswerContent(content);
            String answer = text(root, "answer");
            if (!hasText(answer)) {
                return Optional.empty();
            }
            return Optional.of(new AssistantLlmAnswer(answer, strings(root.path("evidence"))));
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            log.warn("AI assistant request interrupted.", exception);
            return Optional.empty();
        } catch (IllegalArgumentException | IOException exception) {
            log.warn("AI assistant request failed.", exception);
            return Optional.empty();
        }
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

    public record AssistantLlmAnswer(
            String answer,
            List<String> evidence
    ) {
    }
}
