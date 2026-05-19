package com.ssafy.s201.lru.aireport.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationIds;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationScore;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationTrace;
import com.ssafy.s201.lru.counselor.infrastructure.LlmJudgeClient;
import java.io.IOException;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.Map;
import java.util.LinkedHashMap;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiReportLlmClient {

    private static final Logger log = LoggerFactory.getLogger(AiReportLlmClient.class);
    private static final TypeReference<List<String>> STRING_LIST_TYPE = new TypeReference<>() {
    };

    private final ObjectMapper objectMapper;
    private final HttpClient httpClient;
    private final LangfuseTraceClient langfuseTraceClient;
    private final LlmJudgeClient llmJudgeClient;
    private final String gmsKey;
    private final String chatUrl;
    private final String chatModel;

    public AiReportLlmClient(
            ObjectMapper objectMapper,
            LangfuseTraceClient langfuseTraceClient,
            LlmJudgeClient llmJudgeClient,
            @Value("${gms.key:}") String gmsKey,
            @Value("${gms.chat.url}") String chatUrl,
            @Value("${gms.chat.model}") String chatModel
    ) {
        this.objectMapper = objectMapper;
        this.httpClient = HttpClient.newBuilder()
                .connectTimeout(Duration.ofSeconds(10))
                .build();
        this.langfuseTraceClient = langfuseTraceClient;
        this.llmJudgeClient = llmJudgeClient;
        this.gmsKey = resolveGmsKey(gmsKey);
        this.chatUrl = chatUrl;
        this.chatModel = chatModel;
    }

    public AiReportGenerationResult generate(JsonNode inputJson) {
        Instant startedAt = Instant.now();
        if (isBlank(gmsKey)) {
            traceLangfuse(inputJson, null, Map.of(), startedAt, Instant.now(), false, "missing_gms_key");
            throw new IllegalStateException("GMS_KEY is required for AI report generation");
        }

        try {
            JsonNode response = requestChatCompletion(inputJson);
            if ("length".equals(text(response.path("choices").path(0), "finish_reason"))) {
                traceLangfuse(inputJson, null, usage(response), startedAt, Instant.now(), false, "length_finish");
                throw new IllegalStateException("LLM response ended because of output token limit");
            }
            String content = response.path("choices")
                    .path(0)
                    .path("message")
                    .path("content")
                    .asText(null);
            if (isBlank(content)) {
                traceLangfuse(inputJson, null, usage(response), startedAt, Instant.now(), false, "empty_content");
                throw new IllegalStateException("LLM response content is empty");
            }
            log.info("AI report LLM message content. contentBytes={}", utf8Bytes(content));

            JsonNode reportJson = parseReportJson(content);
            AiReportGenerationResult result = new AiReportGenerationResult(
                    localizeUserFacingText(text(reportJson, "overallSummary")),
                    localizeUserFacingTexts(strings(reportJson, "overallStrengths")),
                    localizeUserFacingTexts(strings(reportJson, "overallWeaknesses")),
                    localizeUserFacingText(text(reportJson, "counselorRecommendation")),
                    domainReports(reportJson.path("domainReports")),
                    Map.of(
                            "provider", modelProvider(),
                            "model", modelName(),
                            "response", response
                    )
            );
            traceLangfuse(inputJson, result, usage(response), startedAt, Instant.now(), true, null);
            return result;
        } catch (RuntimeException exception) {
            traceLangfuse(inputJson, null, Map.of(), startedAt, Instant.now(), false, exception.getClass().getSimpleName());
            throw exception;
        }
    }

    public String modelProvider() {
        return "gms-openai";
    }

    public String modelName() {
        return chatModel;
    }

    private JsonNode requestChatCompletion(JsonNode inputJson) {
        String developerPrompt = developerPrompt();
        String userContent = writeJson(inputJson);
        Map<String, Object> body = Map.of(
                "model", chatModel,
                "messages", List.of(
                        Map.of(
                                "role", "developer",
                                "content", developerPrompt
                        ),
                        Map.of(
                                "role", "user",
                                "content", userContent
                        )
                ),
                "response_format", Map.of("type", "json_object")
        );
        String requestBody = writeJson(body);
        log.info(
                "AI report LLM request. url={}, model={}, requestBodyBytes={}, developerPromptBytes={}, userContentBytes={}",
                chatUrl,
                chatModel,
                utf8Bytes(requestBody),
                utf8Bytes(developerPrompt),
                utf8Bytes(userContent)
        );

        HttpRequest request = HttpRequest.newBuilder()
                .uri(URI.create(chatUrl))
                .timeout(Duration.ofSeconds(60))
                .header("Content-Type", "application/json")
                .header("Authorization", "Bearer " + gmsKey)
                .POST(HttpRequest.BodyPublishers.ofString(requestBody, StandardCharsets.UTF_8))
                .build();

        try {
            HttpResponse<String> response = httpClient.send(request, HttpResponse.BodyHandlers.ofString());
            log.info(
                    "AI report LLM response. status={}, responseBodyBytes={}, usage={}",
                    response.statusCode(),
                    utf8Bytes(response.body()),
                    usageSummary(response.body())
            );
            if (response.statusCode() < 200 || response.statusCode() >= 300) {
                throw new IllegalStateException("LLM request failed: HTTP " + response.statusCode());
            }
            return objectMapper.readTree(response.body());
        } catch (IOException exception) {
            throw new IllegalStateException("Failed to call LLM API", exception);
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            throw new IllegalStateException("LLM request was interrupted", exception);
        }
    }

    private String developerPrompt() {
        return """
                당신은 아동 인지 훈련 결과를 상담사가 이해하기 쉽게 요약하는 한국어 리포트 작성자입니다.
                입력으로 session_summary, domain_summaries, game_summaries JSON이 제공됩니다.
                과장된 진단이나 의학적 확정 표현은 피하고, 관찰된 훈련 데이터에 기반한 설명과 상담 권장사항만 작성하세요.

                반드시 아래 JSON 객체 형식으로만 답변하세요. 마크다운, 코드블록, 추가 설명은 넣지 마세요.
                {
                  "overallSummary": "전체 세션 요약",
                  "overallStrengths": ["전체 강점"],
                  "overallWeaknesses": ["전체 보완점"],
                  "counselorRecommendation": "상담사 권장사항",
                  "domainReports": [
                    {
                      "domainCode": "입력 domain_code",
                      "domainName": "입력 domain_name",
                      "domainSummary": "도메인별 요약",
                      "strengthPoints": ["도메인 강점"],
                      "weaknessPoints": ["도메인 보완점"],
                      "observedPatterns": ["관찰 패턴"],
                      "recommendation": "도메인별 권장사항"
                    }
                  ]
                }
                domainReports는 입력 domain_summaries의 각 도메인을 빠짐없이 포함하세요.
                """;
    }

    private void traceLangfuse(
            JsonNode inputJson,
            AiReportGenerationResult result,
            Map<String, Object> usage,
            Instant startedAt,
            Instant endedAt,
            boolean success,
            String statusMessage
    ) {
        Map<String, Object> modelParameters = new LinkedHashMap<>();
        modelParameters.put("provider", modelProvider());

        Map<String, Object> inputSummary = new LinkedHashMap<>();
        inputSummary.put("inputBytes", utf8Bytes(writeJson(inputJson)));
        inputSummary.put("hasSessionSummary", inputJson != null && inputJson.has("session_summary"));
        inputSummary.put("domainSummaryCount", arraySize(inputJson == null ? null : inputJson.path("domain_summaries")));
        inputSummary.put("gameSummaryCount", arraySize(inputJson == null ? null : inputJson.path("game_summaries")));

        Map<String, Object> outputSummary = new LinkedHashMap<>();
        outputSummary.put("success", success);
        outputSummary.put("overallSummaryChars", result == null || result.overallSummary() == null
                ? 0
                : result.overallSummary().length());
        outputSummary.put("strengthCount", result == null ? 0 : result.overallStrengths().size());
        outputSummary.put("weaknessCount", result == null ? 0 : result.overallWeaknesses().size());
        outputSummary.put("domainReportCount", result == null ? 0 : result.domainReports().size());

        Map<String, Object> metadata = new LinkedHashMap<>();
        metadata.put("provider", modelProvider());
        metadata.put("model", modelName());

        GenerationIds ids = langfuseTraceClient.traceGeneration(new GenerationTrace(
                null,
                null,
                "ai-report",
                "AI_REPORT",
                "spring-backend",
                null,
                null,
                chatModel,
                modelParameters,
                inputJson,
                inputSummary,
                result,
                outputSummary,
                usage,
                metadata,
                startedAt,
                endedAt,
                success,
                statusMessage,
                reportScores(result, success, statusMessage)
        ));
        if (success && result != null) {
            llmJudgeClient.judgeGeneration(ids, "AI_REPORT", inputJson, result);
        }
    }

    private List<GenerationScore> reportScores(
            AiReportGenerationResult result,
            boolean success,
            String statusMessage
    ) {
        boolean contextLengthError = isContextLengthError(statusMessage);
        boolean medicalOverclaim = result != null && containsRiskyClaim(resultText(result));
        return List.of(
                booleanScore("schema_valid", success, statusMessage),
                booleanScore("fallback_used", !success, statusMessage),
                booleanScore("context_length_error", contextLengthError, statusMessage),
                numericScore("evidence_count", result == null ? 0 : evidenceCount(result), "AI report section count"),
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

    private int evidenceCount(AiReportGenerationResult result) {
        return nonBlankCount(result.overallStrengths())
                + nonBlankCount(result.overallWeaknesses())
                + (isBlank(result.counselorRecommendation()) ? 0 : 1)
                + result.domainReports().size();
    }

    private int nonBlankCount(List<String> values) {
        if (values == null) {
            return 0;
        }
        return (int) values.stream()
                .filter(value -> !isBlank(value))
                .count();
    }

    private String resultText(AiReportGenerationResult result) {
        if (result == null) {
            return "";
        }
        StringBuilder builder = new StringBuilder();
        append(builder, result.overallSummary());
        result.overallStrengths().forEach(value -> append(builder, value));
        result.overallWeaknesses().forEach(value -> append(builder, value));
        append(builder, result.counselorRecommendation());
        result.domainReports().forEach(report -> {
            append(builder, report.domainSummary());
            report.strengthPoints().forEach(value -> append(builder, value));
            report.weaknessPoints().forEach(value -> append(builder, value));
            report.observedPatterns().forEach(value -> append(builder, value));
            append(builder, report.recommendation());
        });
        return builder.toString();
    }

    private void append(StringBuilder builder, String value) {
        if (!isBlank(value)) {
            builder.append(value).append(' ');
        }
    }

    private boolean containsRiskyClaim(String value) {
        if (isBlank(value)) {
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

    private Map<String, Object> usage(JsonNode response) {
        JsonNode usage = response == null ? null : response.path("usage");
        if (usage == null || !usage.isObject()) {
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
    }

    private int arraySize(JsonNode node) {
        return node != null && node.isArray() ? node.size() : 0;
    }

    private JsonNode parseReportJson(String content) {
        String normalized = stripCodeFence(content);
        try {
            return objectMapper.readTree(normalized);
        } catch (JsonProcessingException exception) {
            throw new IllegalStateException("LLM response is not valid JSON", exception);
        }
    }

    private String stripCodeFence(String content) {
        String value = content == null ? "" : content.trim();
        if (!value.startsWith("```")) {
            return value;
        }

        int firstLineEnd = value.indexOf('\n');
        int lastFenceStart = value.lastIndexOf("```");
        if (firstLineEnd >= 0 && lastFenceStart > firstLineEnd) {
            return value.substring(firstLineEnd + 1, lastFenceStart).trim();
        }
        return value;
    }

    private List<AiDomainReportGenerationResult> domainReports(JsonNode domains) {
        if (!domains.isArray()) {
            return List.of();
        }

        java.util.ArrayList<AiDomainReportGenerationResult> reports = new java.util.ArrayList<>();
        for (JsonNode domain : domains) {
            reports.add(new AiDomainReportGenerationResult(
                    text(domain, "domainCode"),
                    text(domain, "domainName"),
                    localizeUserFacingText(text(domain, "domainSummary")),
                    localizeUserFacingTexts(strings(domain, "strengthPoints")),
                    localizeUserFacingTexts(strings(domain, "weaknessPoints")),
                    localizeUserFacingTexts(strings(domain, "observedPatterns")),
                    localizeUserFacingText(text(domain, "recommendation"))
            ));
        }
        return reports;
    }

    private List<String> localizeUserFacingTexts(List<String> values) {
        return values.stream()
                .map(this::localizeUserFacingText)
                .toList();
    }

    private String localizeUserFacingText(String value) {
        if (value == null) {
            return null;
        }
        return value
                .replace("attentionQuality", "주의집중 신뢰도")
                .replace("qualityLevel", "신뢰도 수준")
                .replace("qualityScore", "신뢰도 점수")
                .replace("low_confidence", "신뢰 낮음")
                .replace("low confidence", "신뢰 낮음")
                .replace("focusedRatio", "집중 유지 비율")
                .replace("awayRatio", "화면 이탈 비율")
                .replace("drowsyRatio", "졸림 비율")
                .replace("avgDurationMs", "평균 반응 시간")
                .replace("avgDurationSeconds", "평균 반응 시간")
                .replace("answerChangeCount", "답변 변경 횟수")
                .replace("tooFastWrongCount", "빠른 오답 수")
                .replace("domainCode", "영역 코드")
                .replace("not_enough_data", "데이터 부족");
    }

    private String text(JsonNode node, String field) {
        JsonNode value = node.path(field);
        return value.isMissingNode() || value.isNull() ? null : value.asText();
    }

    private List<String> strings(JsonNode node, String field) {
        JsonNode value = node.path(field);
        if (value.isMissingNode() || value.isNull()) {
            return List.of();
        }
        if (!value.isArray()) {
            return List.of(value.asText());
        }
        return objectMapper.convertValue(value, STRING_LIST_TYPE);
    }

    private String resolveGmsKey(String configuredKey) {
        if (!isBlank(configuredKey)) {
            return configuredKey.trim();
        }

        return List.of(Path.of(".env"), Path.of("backend", "lru", ".env"))
                .stream()
                .filter(Files::isRegularFile)
                .map(this::readGmsKeyFromEnvFile)
                .filter(value -> !isBlank(value))
                .findFirst()
                .orElse("");
    }

    private String readGmsKeyFromEnvFile(Path path) {
        try {
            return Files.readAllLines(path).stream()
                    .map(String::trim)
                    .filter(line -> line.startsWith("GMS_KEY="))
                    .map(line -> line.substring("GMS_KEY=".length()).trim())
                    .map(this::unquote)
                    .findFirst()
                    .orElse("");
        } catch (IOException exception) {
            return "";
        }
    }

    private String unquote(String value) {
        if (value.length() >= 2
                && ((value.startsWith("\"") && value.endsWith("\""))
                || (value.startsWith("'") && value.endsWith("'")))) {
            return value.substring(1, value.length() - 1);
        }
        return value;
    }

    private String writeJson(Object value) {
        try {
            return objectMapper.writeValueAsString(value);
        } catch (JsonProcessingException exception) {
            throw new IllegalArgumentException("Failed to write JSON", exception);
        }
    }

    private int utf8Bytes(String value) {
        return value == null ? 0 : value.getBytes(StandardCharsets.UTF_8).length;
    }

    private String usageSummary(String responseBody) {
        if (isBlank(responseBody)) {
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

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    public record AiReportGenerationResult(
            String overallSummary,
            List<String> overallStrengths,
            List<String> overallWeaknesses,
            String counselorRecommendation,
            List<AiDomainReportGenerationResult> domainReports,
            Object rawResponse
    ) {
    }

    public record AiDomainReportGenerationResult(
            String domainCode,
            String domainName,
            String domainSummary,
            List<String> strengthPoints,
            List<String> weaknessPoints,
            List<String> observedPatterns,
            String recommendation
    ) {
    }
}
