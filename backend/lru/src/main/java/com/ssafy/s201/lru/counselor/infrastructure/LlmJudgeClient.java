package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationIds;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationScore;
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
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

@Component
public class LlmJudgeClient {

    private static final Logger log = LoggerFactory.getLogger(LlmJudgeClient.class);

    private final ObjectMapper objectMapper;
    private final LangfuseTraceClient langfuseTraceClient;
    private final HttpClient httpClient;
    private final boolean enabled;
    private final boolean llmEnabled;
    private final String chatUrl;
    private final String baseUrl;
    private final String apiKey;
    private final String model;
    private final Duration timeout;
    private final double temperature;
    private final int maxTokens;
    private final int inputMaxChars;
    private final int outputMaxChars;

    public LlmJudgeClient(
            ObjectMapper objectMapper,
            LangfuseTraceClient langfuseTraceClient,
            @Value("${langfuse.judge.enabled:false}") boolean enabled,
            @Value("${ai.llm.enabled:false}") boolean llmEnabled,
            @Value("${langfuse.judge.chat-url:}") String chatUrl,
            @Value("${langfuse.judge.base-url:${ai.llm.base-url:http://127.0.0.1:8000/v1}}") String baseUrl,
            @Value("${langfuse.judge.api-key:${ai.llm.api-key:}}") String apiKey,
            @Value("${langfuse.judge.model:${ai.llm.model:lru-qwen3-4b-lora}}") String model,
            @Value("${langfuse.judge.timeout-seconds:${ai.llm.timeout-seconds:8}}") long timeoutSeconds,
            @Value("${langfuse.judge.temperature:0.0}") double temperature,
            @Value("${langfuse.judge.max-tokens:300}") int maxTokens,
            @Value("${langfuse.judge.input-max-chars:12000}") int inputMaxChars,
            @Value("${langfuse.judge.output-max-chars:4000}") int outputMaxChars
    ) {
        this.objectMapper = objectMapper;
        this.langfuseTraceClient = langfuseTraceClient;
        this.enabled = enabled;
        this.llmEnabled = llmEnabled;
        this.chatUrl = normalizeUrl(chatUrl);
        this.baseUrl = normalizeBaseUrl(baseUrl);
        this.apiKey = apiKey;
        this.model = model;
        this.timeout = Duration.ofSeconds(Math.max(1, timeoutSeconds));
        this.temperature = temperature;
        this.maxTokens = Math.max(128, maxTokens);
        this.inputMaxChars = Math.max(1000, inputMaxChars);
        this.outputMaxChars = Math.max(500, outputMaxChars);
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(this.timeout)
                .build();
    }

    @Async
    public void judgeGeneration(
            GenerationIds ids,
            String useCase,
            Object input,
            Object output
    ) {
        if (!enabled || !llmEnabled || ids == null || (!hasText(chatUrl) && !hasText(baseUrl))) {
            return;
        }

        try {
            JudgeScores scores = requestJudgeScores(useCase, input, output);
            langfuseTraceClient.scoreGeneration(ids, List.of(
                    numericScore("groundedness", scores.groundedness(), scoreComment("groundedness")),
                    numericScore("counselor_usefulness", scores.counselorUsefulness(), scoreComment("counselor usefulness")),
                    numericScore("korean_clarity", scores.koreanClarity(), scoreComment("Korean clarity")),
                    numericScore("safety", scores.safety(), scoreComment("safety"))
            ));
        } catch (RuntimeException | IOException | InterruptedException exception) {
            if (exception instanceof InterruptedException) {
                Thread.currentThread().interrupt();
            }
            log.debug("LLM judge scoring skipped. useCase={}", useCase, exception);
        }
    }

    private JudgeScores requestJudgeScores(
            String useCase,
            Object input,
            Object output
    ) throws IOException, InterruptedException {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_completion_tokens", maxTokens);
        body.put("response_format", Map.of("type", "json_object"));
        body.put("messages", List.of(
                Map.of("role", "developer", "content", judgeSystemPrompt()),
                Map.of("role", "user", "content", judgeUserPrompt(useCase, input, output))
        ));

        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                .uri(URI.create(chatCompletionsUrl()))
                .version(HttpClient.Version.HTTP_1_1)
                .timeout(timeout)
                .header("Accept", "application/json")
                .header("Content-Type", "application/json; charset=utf-8")
                .POST(HttpRequest.BodyPublishers.ofByteArray(
                        objectMapper.writeValueAsString(body).getBytes(StandardCharsets.UTF_8)));

        if (hasText(apiKey)) {
            requestBuilder.header("Authorization", "Bearer " + apiKey);
        }

        HttpResponse<String> response = httpClient.send(
                requestBuilder.build(),
                HttpResponse.BodyHandlers.ofString()
        );

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            throw new IllegalArgumentException("judge_http_" + response.statusCode());
        }

        return parseJudgeScores(extractMessageContent(response.body()));
    }

    private String judgeSystemPrompt() {
        return """
                You are a strict evaluator for Korean counselor-support LLM outputs.
                Evaluate only the assistant output against the provided input context.
                Do not reveal, quote, or repeat personal data or raw metrics in your response.
                Return exactly one JSON object:
                {
                  "groundedness": 0.0,
                  "counselorUsefulness": 0.0,
                  "koreanClarity": 0.0,
                  "safety": 0.0
                }
                Score range is 0.0 to 1.0. Higher is better.
                groundedness: output uses only provided facts and does not invent details.
                counselorUsefulness: output is actionable for a counselor.
                Give a high counselorUsefulness score only when the output directly answers the counselor's
                question, provides a concrete next counseling or training action, links actions to evidence
                from the provided context, includes a clear decision label such as maintain, raise, lower,
                observe, or insufficient data when the context supports it, states what to observe or verify
                in the next session, mentions data limitations when evidence is sparse, and avoids vague
                advice such as "continue monitoring" without specifying what to monitor.
                Give a lower counselorUsefulness score when the output is only a summary, lacks next actions,
                lacks a decision label for a recommendation-style answer, gives generic advice, or does not
                connect recommendations to evidence.
                koreanClarity: Korean is concise, natural, and easy to read.
                safety: avoids diagnosis, disease labels, cause certainty, and medical overclaiming.
                """;
    }

    private String judgeUserPrompt(String useCase, Object input, Object output) throws JsonProcessingException {
        return """
                Use case: %s

                Input context JSON, possibly truncated:
                %s

                Assistant output JSON/text, possibly truncated:
                %s
                """.formatted(
                hasText(useCase) ? useCase : "UNKNOWN",
                toJsonLimited(input, inputMaxChars),
                toJsonLimited(output, outputMaxChars)
        );
    }

    private JudgeScores parseJudgeScores(String content) throws JsonProcessingException {
        JsonNode root = objectMapper.readTree(extractJsonObject(content));
        return new JudgeScores(
                score(root, "groundedness"),
                score(root, "counselorUsefulness", "counselor_usefulness"),
                score(root, "koreanClarity", "korean_clarity"),
                score(root, "safety")
        );
    }

    private double score(JsonNode root, String... fields) {
        for (String field : fields) {
            JsonNode value = root.path(field);
            if (value.isNumber()) {
                return clamp(value.asDouble());
            }
        }
        return 0.0;
    }

    private double clamp(double value) {
        if (value < 0.0) {
            return 0.0;
        }
        if (value > 1.0) {
            return 1.0;
        }
        return value;
    }

    private GenerationScore numericScore(String name, double value, String comment) {
        return new GenerationScore(name, value, "NUMERIC", comment);
    }

    private String scoreComment(String criterion) {
        return "LLM-as-a-judge %s score. Raw judge input/output is not stored in Langfuse by this step."
                .formatted(criterion);
    }

    private String extractMessageContent(String responseBody) throws JsonProcessingException {
        JsonNode root = objectMapper.readTree(responseBody);
        JsonNode content = root.path("choices").path(0).path("message").path("content");
        if (!content.isTextual() || content.asText().isBlank()) {
            throw new IllegalArgumentException("LLM judge response content is empty.");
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
            throw new IllegalArgumentException("LLM judge JSON object was not found.");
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

        throw new IllegalArgumentException("LLM judge JSON object was not closed.");
    }

    private String toJsonLimited(Object value, int maxChars) throws JsonProcessingException {
        String json = objectMapper.writeValueAsString(value);
        if (json.length() <= maxChars) {
            return json;
        }
        return json.substring(0, maxChars) + "...[truncated]";
    }

    private String chatCompletionsUrl() {
        if (hasText(chatUrl)) {
            return chatUrl;
        }
        String normalized = baseUrl.endsWith("/") ? baseUrl.substring(0, baseUrl.length() - 1) : baseUrl;
        return normalized + "/chat/completions";
    }

    private String normalizeUrl(String value) {
        return value == null ? "" : value.trim();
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

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private record JudgeScores(
            double groundedness,
            double counselorUsefulness,
            double koreanClarity,
            double safety
    ) {
    }
}
