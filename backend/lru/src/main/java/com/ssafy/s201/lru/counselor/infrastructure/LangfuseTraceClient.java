package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.Instant;
import java.util.Base64;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class LangfuseTraceClient {

    private static final Logger log = LoggerFactory.getLogger(LangfuseTraceClient.class);

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final boolean enabled;
    private final boolean capturePayload;
    private final String baseUrl;
    private final String publicKey;
    private final String secretKey;
    private final String environment;
    private final String release;
    private final Duration timeout;

    public LangfuseTraceClient(
            ObjectMapper objectMapper,
            @Value("${langfuse.enabled:false}") boolean enabled,
            @Value("${langfuse.capture-payload:false}") boolean capturePayload,
            @Value("${langfuse.base-url:https://cloud.langfuse.com}") String baseUrl,
            @Value("${langfuse.public-key:}") String publicKey,
            @Value("${langfuse.secret-key:}") String secretKey,
            @Value("${langfuse.environment:local}") String environment,
            @Value("${langfuse.release:}") String release,
            @Value("${langfuse.timeout-seconds:3}") long timeoutSeconds
    ) {
        this.objectMapper = objectMapper;
        this.enabled = enabled;
        this.capturePayload = capturePayload;
        this.baseUrl = trimTrailingSlash(baseUrl);
        this.publicKey = publicKey;
        this.secretKey = secretKey;
        this.environment = environment;
        this.release = release;
        this.timeout = Duration.ofSeconds(Math.max(1, timeoutSeconds));
        this.httpClient = HttpClient.newBuilder()
                .version(HttpClient.Version.HTTP_1_1)
                .connectTimeout(this.timeout)
                .build();
    }

    public GenerationIds traceGeneration(GenerationTrace trace) {
        String traceId = hasText(trace.traceId()) ? trace.traceId() : randomHexId(32);
        String generationId = hasText(trace.generationId()) ? trace.generationId() : randomHexId(16);
        if (!enabled || !hasText(baseUrl) || !hasText(publicKey) || !hasText(secretKey)) {
            return null;
        }

        try {
            Instant timestamp = trace.startedAt() == null ? Instant.now() : trace.startedAt();
            Map<String, Object> requestBody = Map.of(
                    "batch",
                    List.of(
                            event("trace-create", timestamp, traceBody(traceId, trace)),
                            event("generation-create", timestamp, generationBody(traceId, generationId, trace))
                    )
            );
            sendAsync(objectMapper.writeValueAsString(requestBody));
            sendScoresAsync(traceId, generationId, trace.scores());
        } catch (RuntimeException | JsonProcessingException exception) {
            log.debug("Langfuse trace skipped.", exception);
        }
        return new GenerationIds(traceId, generationId);
    }

    public void scoreGeneration(GenerationIds ids, List<GenerationScore> scores) {
        if (ids == null) {
            return;
        }
        if (!enabled || !hasText(baseUrl) || !hasText(publicKey) || !hasText(secretKey)) {
            return;
        }
        sendScoresAsync(ids.traceId(), ids.generationId(), scores);
    }

    private Map<String, Object> traceBody(String traceId, GenerationTrace trace) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", traceId);
        body.put("timestamp", iso(trace.startedAt()));
        putIfPresent(body, "name", trace.name());
        putIfPresent(body, "userId", trace.userId());
        putIfPresent(body, "sessionId", trace.sessionId());
        body.put("input", capturePayload ? trace.input() : trace.inputSummary());
        body.put("output", capturePayload ? trace.output() : trace.outputSummary());
        body.put("environment", environment);
        body.put("metadata", metadata(trace));
        body.put("tags", hasText(trace.useCase())
                ? List.of(trace.useCase(), trace.success() ? "success" : "fallback_or_error")
                : List.of(trace.success() ? "success" : "fallback_or_error"));
        if (hasText(release)) {
            body.put("release", release);
        }
        return body;
    }

    private Map<String, Object> generationBody(String traceId, String generationId, GenerationTrace trace) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", generationId);
        body.put("traceId", traceId);
        body.put("name", (hasText(trace.name()) ? trace.name() : "llm") + ".generation");
        body.put("startTime", iso(trace.startedAt()));
        body.put("endTime", iso(trace.endedAt()));
        putIfPresent(body, "model", trace.model());
        body.put("modelParameters", trace.modelParameters());
        body.put("input", capturePayload ? trace.input() : trace.inputSummary());
        body.put("output", capturePayload ? trace.output() : trace.outputSummary());
        body.put("environment", environment);
        body.put("metadata", metadata(trace));
        body.put("level", trace.success() ? "DEFAULT" : "ERROR");
        if (!trace.success() && hasText(trace.statusMessage())) {
            body.put("statusMessage", trace.statusMessage());
        }
        if (trace.usage() != null && !trace.usage().isEmpty()) {
            body.put("usage", trace.usage());
            body.put("usageDetails", trace.usage());
        }
        return body;
    }

    private Map<String, Object> metadata(GenerationTrace trace) {
        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("environment", environment);
        putIfPresent(metadata, "useCase", trace.useCase());
        putIfPresent(metadata, "source", trace.source());
        metadata.put("status", trace.success() ? "success" : "fallback_or_error");
        if (trace.metadata() != null) {
            metadata.putAll(trace.metadata());
        }
        return metadata;
    }

    private Map<String, Object> event(String type, Instant timestamp, Map<String, Object> body) {
        Map<String, Object> event = new LinkedHashMap<>();
        event.put("id", UUID.randomUUID().toString());
        event.put("type", type);
        event.put("timestamp", iso(timestamp));
        event.put("body", body);
        return event;
    }

    private void sendAsync(String requestBody) {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/public/ingestion"))
                .timeout(timeout)
                .header("Accept", "application/json")
                .header("Content-Type", "application/json; charset=utf-8")
                .header("Authorization", "Basic " + basicAuth())
                .POST(HttpRequest.BodyPublishers.ofByteArray(requestBody.getBytes(StandardCharsets.UTF_8)))
                .build();

        httpClient.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .thenAccept(response -> {
                    if (response.statusCode() < 200 || response.statusCode() >= 300) {
                        log.debug("Langfuse trace ingestion failed. status={}, body={}",
                                response.statusCode(),
                                truncate(response.body()));
                    }
                })
                .exceptionally(exception -> {
                    log.debug("Langfuse trace ingestion failed.", exception);
                    return null;
                });
    }

    private void sendScoresAsync(String traceId, String generationId, List<GenerationScore> scores) {
        if (scores == null || scores.isEmpty()) {
            return;
        }
        scores.stream()
                .filter(score -> score != null && hasText(score.name()))
                .forEach(score -> {
                    try {
                        sendScoreAsync(objectMapper.writeValueAsString(scoreBody(traceId, generationId, score)));
                    } catch (JsonProcessingException exception) {
                        log.debug("Langfuse score skipped. name={}", score.name(), exception);
                    }
                });
    }

    private Map<String, Object> scoreBody(String traceId, String generationId, GenerationScore score) {
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("id", "%s-%s-%s".formatted(traceId, generationId, score.name()));
        body.put("traceId", traceId);
        body.put("observationId", generationId);
        body.put("name", score.name());
        body.put("value", score.value());
        putIfPresent(body, "dataType", score.dataType());
        putIfPresent(body, "comment", truncateScoreComment(score.comment()));
        return body;
    }

    private void sendScoreAsync(String requestBody) {
        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(baseUrl + "/api/public/scores"))
                .timeout(timeout)
                .header("Accept", "application/json")
                .header("Content-Type", "application/json; charset=utf-8")
                .header("Authorization", "Basic " + basicAuth())
                .POST(HttpRequest.BodyPublishers.ofByteArray(requestBody.getBytes(StandardCharsets.UTF_8)))
                .build();

        httpClient.sendAsync(request, HttpResponse.BodyHandlers.ofString())
                .thenAccept(response -> {
                    if (response.statusCode() < 200 || response.statusCode() >= 300) {
                        log.debug("Langfuse score ingestion failed. status={}, body={}",
                                response.statusCode(),
                                truncate(response.body()));
                    }
                })
                .exceptionally(exception -> {
                    log.debug("Langfuse score ingestion failed.", exception);
                    return null;
                });
    }

    private String basicAuth() {
        String value = publicKey + ":" + secretKey;
        return Base64.getEncoder().encodeToString(value.getBytes(StandardCharsets.UTF_8));
    }

    private String iso(Instant instant) {
        return (instant == null ? Instant.now() : instant).toString();
    }

    private String trimTrailingSlash(String value) {
        if (value == null) {
            return "";
        }
        String trimmed = value.trim();
        return trimmed.endsWith("/") ? trimmed.substring(0, trimmed.length() - 1) : trimmed;
    }

    private String truncate(String value) {
        if (value == null || value.length() <= 500) {
            return value;
        }
        return value.substring(0, 500) + "...";
    }

    private String truncateScoreComment(String value) {
        if (value == null || value.length() <= 500) {
            return value;
        }
        return value.substring(0, 497) + "...";
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private void putIfPresent(Map<String, Object> payload, String key, Object value) {
        if (value != null) {
            payload.put(key, value);
        }
    }

    private String randomHexId(int length) {
        String value = UUID.randomUUID().toString().replace("-", "")
                + UUID.randomUUID().toString().replace("-", "");
        return value.substring(0, length).toLowerCase();
    }

    public record GenerationTrace(
            String traceId,
            String generationId,
            String name,
            String useCase,
            String source,
            String userId,
            String sessionId,
            String model,
            Map<String, Object> modelParameters,
            Object input,
            Object inputSummary,
            Object output,
            Object outputSummary,
            Map<String, Object> usage,
            Map<String, Object> metadata,
            Instant startedAt,
            Instant endedAt,
            boolean success,
            String statusMessage,
            List<GenerationScore> scores
    ) {
    }

    public record GenerationScore(
            String name,
            Object value,
            String dataType,
            String comment
    ) {
    }

    public record GenerationIds(
            String traceId,
            String generationId
    ) {
    }
}
