package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationIds;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationScore;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationTrace;
import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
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
import java.util.function.Consumer;
import java.util.regex.Pattern;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

@Component
public class AiAssistantLlmClient {

    private static final Logger log = LoggerFactory.getLogger(AiAssistantLlmClient.class);
    private static final int MIN_MAX_TOKENS = 128;
    private static final int CONTEXT_RETRY_MAX_TOKENS = 256;
    private static final Pattern MILLISECOND_VALUE_PATTERN =
            Pattern.compile("(\\d+(?:\\.\\d+)?)\\s*ms\\b", Pattern.CASE_INSENSITIVE);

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

    public AiAssistantLlmClient(
            ObjectMapper objectMapper,
            LangfuseTraceClient langfuseTraceClient,
            LlmJudgeClient llmJudgeClient,
            @Value("${ai.llm.enabled:false}") boolean enabled,
            @Value("${ai.llm.base-url:http://localhost:8000/v1}") String baseUrl,
            @Value("${ai.llm.api-key:}") String apiKey,
            @Value("${ai.llm.model:lru-qwen3-4b-lora}") String model,
            @Value("${ai.llm.timeout-seconds:8}") long timeoutSeconds,
            @Value("${ai.llm.temperature:0.2}") double temperature,
            @Value("${ai.llm.assistant.max-tokens:${ai.llm.max-tokens:768}}") int maxTokens
    ) {
        this.objectMapper = objectMapper;
        this.langfuseTraceClient = langfuseTraceClient;
        this.llmJudgeClient = llmJudgeClient;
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

    public Optional<AssistantLlmAnswer> answerStream(
            String question,
            Map<String, Object> context,
            Consumer<String> deltaConsumer
    ) {
        if (!enabled || !hasText(baseUrl)) {
            return Optional.empty();
        }

        try {
            LlmRequestResult result = requestAnswerStream(question, context, maxTokens, deltaConsumer);

            if (result.answer().isPresent()) {
                return result.answer();
            }

            if (result.retryableContextLengthError() && maxTokens > CONTEXT_RETRY_MAX_TOKENS) {
                return requestAnswerStream(question, context, CONTEXT_RETRY_MAX_TOKENS, deltaConsumer).answer();
            }

            return Optional.empty();
        } catch (InterruptedException exception) {
            Thread.currentThread().interrupt();
            log.warn("AI assistant streaming request interrupted.", exception);
            return Optional.empty();
        } catch (IllegalArgumentException | IOException exception) {
            log.warn("AI assistant streaming request failed.", exception);
            return Optional.empty();
        }
    }

    private LlmRequestResult requestAnswerStream(
            String question,
            Map<String, Object> context,
            int tokenBudget,
            Consumer<String> deltaConsumer
    ) throws IOException, InterruptedException {
        Instant startedAt = Instant.now();
        String systemPrompt = streamingSystemPrompt(contextType(context));
        String userPrompt = userPrompt(question, context);
        int systemPromptBytes = systemPrompt.getBytes(StandardCharsets.UTF_8).length;
        int userPromptBytes = userPrompt.getBytes(StandardCharsets.UTF_8).length;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_tokens", tokenBudget);
        body.put("stream", true);
        body.put("messages", List.of(
                Map.of("role", "system", "content", systemPrompt),
                Map.of("role", "user", "content", userPrompt)
        ));
        String requestBody = objectMapper.writeValueAsString(body);
        int requestBodyBytes = requestBody.getBytes(StandardCharsets.UTF_8).length;
        String url = chatCompletionsUrl();
        log.info(
                "AI assistant streaming request. url={}, model={}, maxTokens={}, requestBodyBytes={}, systemPromptBytes={}, userPromptBytes={}",
                url,
                model,
                tokenBudget,
                requestBodyBytes,
                systemPromptBytes,
                userPromptBytes
        );

        HttpRequest.Builder requestBuilder = HttpRequest.newBuilder()
                .uri(URI.create(url))
                .version(HttpClient.Version.HTTP_1_1)
                .timeout(timeout)
                .header("Accept", "text/event-stream")
                .header("Content-Type", "application/json; charset=utf-8")
                .POST(HttpRequest.BodyPublishers.ofByteArray(requestBody.getBytes(StandardCharsets.UTF_8)));

        if (hasText(apiKey)) {
            requestBuilder.header("Authorization", "Bearer " + apiKey);
        }

        Instant requestSendStartedAt = Instant.now();
        log.info(
                "AI assistant streaming request send started. url={}, model={}, maxTokens={}, startedAt={}",
                url,
                model,
                tokenBudget,
                requestSendStartedAt
        );
        HttpResponse<InputStream> response = httpClient.send(
                requestBuilder.build(),
                HttpResponse.BodyHandlers.ofInputStream()
        );
        Instant responseHeadersAt = Instant.now();
        log.info(
                "AI assistant streaming response headers received. status={}, startedAt={}, receivedAt={}, elapsedMs={}",
                response.statusCode(),
                requestSendStartedAt,
                responseHeadersAt,
                elapsedMs(requestSendStartedAt, responseHeadersAt)
        );

        if (response.statusCode() < 200 || response.statusCode() >= 300) {
            String responseBody = readBody(response.body());
            boolean retryable = isContextLengthError(responseBody) && tokenBudget > CONTEXT_RETRY_MAX_TOKENS;
            log.warn(
                    "AI assistant streaming request failed. status={}, maxTokens={}, retryableContextLengthError={}, body={}",
                    response.statusCode(),
                    tokenBudget,
                    retryable,
                    truncate(responseBody)
            );
            traceLangfuse(
                    question,
                    context,
                    tokenBudget,
                    1,
                    1,
                    requestBodyBytes,
                    systemPromptBytes,
                    userPromptBytes,
                    null,
                    List.of(),
                    usage(responseBody),
                    startedAt,
                    Instant.now(),
                    false,
                    statusKind(response.statusCode(), responseBody),
                    false
            );
            return new LlmRequestResult(Optional.empty(), retryable);
        }

        StringBuilder streamedContent = new StringBuilder();
        Instant firstDeltaReceivedAt = null;
        boolean lengthFinished = false;
        try (BufferedReader reader = new BufferedReader(new InputStreamReader(response.body(), StandardCharsets.UTF_8))) {
            String line;
            while ((line = reader.readLine()) != null) {
                if (!line.startsWith("data:")) {
                    continue;
                }

                String data = line.substring(5).trim();
                if (data.isBlank() || "[DONE]".equals(data)) {
                    continue;
                }

                JsonNode root = objectMapper.readTree(data);
                if ("length".equals(text(root.path("choices").path(0), "finish_reason"))) {
                    lengthFinished = true;
                }
                String delta = extractDeltaContent(root);
                if (delta == null || delta.isEmpty()) {
                    continue;
                }

                if (firstDeltaReceivedAt == null) {
                    firstDeltaReceivedAt = Instant.now();
                    log.info(
                            "AI assistant streaming first delta received. status={}, headersReceivedAt={}, firstDeltaAt={}, firstDeltaElapsedMs={}, totalElapsedMs={}",
                            response.statusCode(),
                            responseHeadersAt,
                            firstDeltaReceivedAt,
                            elapsedMs(responseHeadersAt, firstDeltaReceivedAt),
                            elapsedMs(requestSendStartedAt, firstDeltaReceivedAt)
                    );
                }
                String localizedDelta = localizeUserFacingText(delta);
                streamedContent.append(localizedDelta);
                deltaConsumer.accept(localizedDelta);
            }
        }
        Instant streamCompletedAt = Instant.now();
        log.info(
                "AI assistant streaming response completed. status={}, headersReceivedAt={}, completedAt={}, streamElapsedMs={}, totalElapsedMs={}, streamedContentBytes={}",
                response.statusCode(),
                responseHeadersAt,
                streamCompletedAt,
                elapsedMs(responseHeadersAt, streamCompletedAt),
                elapsedMs(requestSendStartedAt, streamCompletedAt),
                utf8Bytes(streamedContent.toString())
        );

        String answer = localizeUserFacingText(streamedContent.toString().strip());
        if (!hasText(answer)) {
            traceLangfuse(
                    question,
                    context,
                    tokenBudget,
                    1,
                    1,
                    requestBodyBytes,
                    systemPromptBytes,
                    userPromptBytes,
                    null,
                    List.of(),
                    Map.of(),
                    startedAt,
                    Instant.now(),
                    false,
                    lengthFinished ? "stream_length_finish" : "empty_streamed_answer",
                    true
            );
            return new LlmRequestResult(Optional.empty(), false);
        }

        List<String> evidence = List.of();
        traceLangfuse(
                question,
                context,
                tokenBudget,
                1,
                1,
                requestBodyBytes,
                systemPromptBytes,
                userPromptBytes,
                answer,
                evidence,
                Map.of(),
                startedAt,
                Instant.now(),
                true,
                lengthFinished ? "stream_length_finish" : null,
                true
        );
        return new LlmRequestResult(
                Optional.of(new AssistantLlmAnswer(answer, evidence)),
                false
        );
    }

    private LlmRequestResult requestAnswer(
            String question,
            Map<String, Object> context,
            int tokenBudget,
            int attempt,
            int totalAttempts
    ) throws IOException, InterruptedException {
        Instant startedAt = Instant.now();
        String systemPrompt = systemPrompt(contextType(context));
        String userPrompt = userPrompt(question, context);
        int systemPromptBytes = systemPrompt.getBytes(StandardCharsets.UTF_8).length;
        int userPromptBytes = userPrompt.getBytes(StandardCharsets.UTF_8).length;
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("model", model);
        body.put("temperature", temperature);
        body.put("max_tokens", tokenBudget);
        body.put("response_format", Map.of("type", "json_object"));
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

        Instant requestSendStartedAt = Instant.now();
        log.info(
                "AI assistant request send started. url={}, model={}, maxTokens={}, attempt={}/{}, startedAt={}",
                url,
                model,
                tokenBudget,
                attempt,
                totalAttempts,
                requestSendStartedAt
        );
        HttpResponse<String> response = httpClient.send(
                requestBuilder.build(),
                HttpResponse.BodyHandlers.ofString()
        );
        Instant responseReceivedAt = Instant.now();
        log.info(
                "AI assistant response received. status={}, attempt={}/{}, startedAt={}, receivedAt={}, elapsedMs={}, responseBodyBytes={}, usage={}",
                response.statusCode(),
                attempt,
                totalAttempts,
                requestSendStartedAt,
                responseReceivedAt,
                elapsedMs(requestSendStartedAt, responseReceivedAt),
                utf8Bytes(response.body()),
                usage(response.body())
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
                    statusKind(response.statusCode(), response.body()),
                    false
            );
            return new LlmRequestResult(Optional.empty(), retryable);
        }

        String finishReason = extractFinishReason(response.body());
        if ("length".equals(finishReason)) {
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
                    Instant.now(),
                    false,
                    "length_finish",
                    false
            );
            return new LlmRequestResult(Optional.empty(), false);
        }

        String content = extractMessageContent(response.body());
        ParsedAnswerContent parsed = parseAnswerContent(content, false);
        String answer = localizeUserFacingText(text(parsed.root(), "answer"));
        if (!hasText(answer)) {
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
                    Instant.now(),
                    false,
                    "empty_answer",
                    parsed.schemaValid()
            );
            return new LlmRequestResult(Optional.empty(), false);
        }
        List<String> evidence = strings(parsed.root().path("evidence")).stream()
                .map(this::localizeUserFacingText)
                .toList();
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
                null,
                parsed.schemaValid()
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
            String statusMessage,
            boolean schemaValid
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

        GenerationIds ids = langfuseTraceClient.traceGeneration(new GenerationTrace(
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
                statusMessage,
                assistantScores(answer, evidence, success, statusMessage, schemaValid)
        ));
        if (success && hasText(answer)) {
            llmJudgeClient.judgeGeneration(
                    ids,
                    "COUNSELOR_ASSISTANT",
                    input,
                    Map.of("answer", answer, "evidence", evidence == null ? List.of() : evidence)
            );
        }
    }

    private List<GenerationScore> assistantScores(
            String answer,
            List<String> evidence,
            boolean success,
            String statusMessage,
            boolean schemaValid
    ) {
        boolean contextLengthError = isContextLengthError(statusMessage);
        boolean medicalOverclaim = containsRiskyClaim(answer);
        return List.of(
                booleanScore("schema_valid", schemaValid, schemaValid ? "Valid assistant JSON schema" : statusMessage),
                booleanScore("fallback_used", !success, statusMessage),
                booleanScore("context_length_error", contextLengthError, statusMessage),
                numericScore("evidence_count", evidence == null ? 0 : evidence.size(), "Assistant evidence count"),
                booleanScore("action_step_present", hasActionStep(answer),
                        "Answer contains an observable next counselor/training action"),
                booleanScore("evidence_linked_to_action", hasEvidenceLinkedToAction(answer, evidence),
                        "Answer links next action wording with evidence or metric wording"),
                booleanScore("decision_label_present", hasDecisionLabel(answer),
                        "Answer includes a maintain, raise, lower, observe, or insufficient-data decision label"),
                booleanScore("limitation_present", hasLimitationStatement(answer),
                        "Answer states data limits, uncertainty, or insufficient evidence"),
                booleanScore("monitoring_target_present", hasMonitoringTarget(answer),
                        "Answer specifies what to watch, check, observe, or verify next"),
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

    private String streamingSystemPrompt(String contextType) {
        return """
                You are a Korean counselor-support assistant for child training data.
                Answer in Korean plain text only. Do not return JSON, markdown, code fences, keys, field names,
                English metric labels, or English units.

                Use only the provided context. Do not diagnose, infer causes, invent facts, or generalize
                from one session/game/metric. Keep the answer concise but useful for a counselor.

                Mandatory wording rules:
                - Translate internal labels into natural Korean.
                - Do not write ms, avgDurationMs, focusedRatio, awayRatio, problemCount, answerChangeCount,
                  tooFastWrongCount, attentionQuality, qualityLevel, sessionGameId, or domainCode.
                - Convert millisecond durations to seconds in Korean, for example 34740ms -> 약 34.7초.
                - Use percentages and child/game/domain names only when they are present in the context.
                - End with one concrete next observation or training check.

                Context-specific focus:
                %s
                """.formatted(contextSpecificPrompt(contextType));
    }

    private String systemPrompt(String contextType) {
        return """
                You are a Korean counselor-support decision assistant for child training data.
                Use only the provided context. Do not diagnose, infer causes, invent facts, or generalize
                from one session/game/metric. Follow answerRules as mandatory task rules.

                Return exactly one JSON object:
                {"answer":"상담사에게 보여줄 한국어 답변","evidence":["한국어로 쓴 구체적인 근거"]}

                The JSON keys must remain answer and evidence, but every user-facing value must be Korean.
                Do not expose English metric labels or internal JSON field names. Never write terms such as
                attentionQuality, qualityLevel, low_confidence, focusedRatio, awayRatio, bucketTrend, domainTrends,
                firstVsSecondHalf, overallAccuracy, problemCount, tooFastWrongCount, answerChangeCount,
                sessionGameId, domainCode, or compressionPolicy in the user-facing answer. Translate them as follows:
                accuracy=정답률, avg duration=평균 반응 시간, duration=반응 시간,
                confidence=신뢰도, difficulty=난이도, problem count=문항 수,
                fast wrong/too fast wrong=빠른 오답, maintain=유지, raise=상향,
                lower=하향, observe=관찰, insufficient data=데이터 부족.

                In answer, use this order: 결론, 근거, 판단, 다음 상담/훈련 액션, 주의점.
                Use one 판단 label when supported: 유지, 상향, 하향, 관찰, or 데이터 부족.
                Connect actions to evidence. If data is sparse, say what is not confirmed.

                Context-specific focus:
                %s
                Do not use markdown or code fences.
                """.formatted(contextSpecificPrompt(contextType));
    }

    private String contextSpecificPrompt(String contextType) {
        return switch (contextType == null ? "" : contextType) {
            case "RECENT_SUMMARY", "DATE_SUMMARY" ->
                    "- 근거가 있는 관찰값만 사용해 강점과 보완 영역을 구분하세요.\n"
                            + "- 강화할 부분, 다음에 확인할 지표, 난이도 유지 또는 조정 여부를 한국어로 말하세요.";
            case "WRONG_PROBLEMS" ->
                    "- 오답을 영역, 게임, 난이도, 반응 시간, 문항 유형 같은 관찰 가능한 패턴으로 묶으세요.\n"
                            + "- 같은 유형 재시도, 난이도 하향, 설명 추가, 반응 시간 관찰 중 하나의 복습 액션으로 마무리하세요.";
            case "PERIOD_TREND" ->
                    "- 요약된 추세 데이터만 사용하고 모든 회차를 개별 검토했다고 말하지 마세요.\n"
                            + "- 추세를 유지, 조정, 관찰 중 하나로 풀고 다음 확인 지표를 한국어로 말하세요.";
            case "GROWTH_COMPARISON" ->
                    "- 가능한 경우 첫 회차와 최근 회차의 구체적인 변화량을 비교하세요.\n"
                            + "- 안정적인 성장과 게임 구성이 달라 생긴 불확실성을 분리해서 설명하세요.";
            case "LEVEL_RECOMMENDATION" ->
                    "- ruleBasedRecommendation을 기준으로 삼고 그 추천과 충돌하지 마세요.\n"
                            + "- 가능한 모든 추천 항목에 대해 게임, 난이도, 문항 수, 신뢰도, 이유, 근거를 한국어로 언급하세요.";
            default ->
                    "- 상담사의 질문에 먼저 답하고, 근거와 다음 액션 하나를 한국어로 제시하세요.";
        };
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

    private String extractFinishReason(String responseBody) throws JsonProcessingException {
        JsonNode root = objectMapper.readTree(responseBody);
        return text(root.path("choices").path(0), "finish_reason");
    }

    private String extractDeltaContent(JsonNode root) {
        JsonNode content = root.path("choices").path(0).path("delta").path("content");
        return content.isTextual() ? content.asText() : null;
    }

    private String extractAnswerPrefix(String content) {
        int keyStart = content.indexOf("\"answer\"");
        if (keyStart < 0) {
            return "";
        }

        int colon = content.indexOf(':', keyStart + "\"answer\"".length());
        if (colon < 0) {
            return "";
        }

        int quoteStart = -1;
        for (int index = colon + 1; index < content.length(); index++) {
            if (!Character.isWhitespace(content.charAt(index))) {
                quoteStart = content.charAt(index) == '"' ? index : -1;
                break;
            }
        }
        if (quoteStart < 0) {
            return "";
        }

        StringBuilder answer = new StringBuilder();
        for (int index = quoteStart + 1; index < content.length(); index++) {
            char current = content.charAt(index);
            if (current == '"') {
                break;
            }
            if (current != '\\') {
                answer.append(current);
                continue;
            }
            if (index + 1 >= content.length()) {
                break;
            }
            char escaped = content.charAt(++index);
            switch (escaped) {
                case '"', '\\', '/' -> answer.append(escaped);
                case 'b' -> answer.append('\b');
                case 'f' -> answer.append('\f');
                case 'n' -> answer.append('\n');
                case 'r' -> answer.append('\r');
                case 't' -> answer.append('\t');
                case 'u' -> {
                    if (index + 4 >= content.length()) {
                        return answer.toString();
                    }
                    String hex = content.substring(index + 1, index + 5);
                    try {
                        answer.append((char) Integer.parseInt(hex, 16));
                        index += 4;
                    } catch (NumberFormatException exception) {
                        return answer.toString();
                    }
                }
                default -> answer.append(escaped);
            }
        }
        return answer.toString();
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

    private ParsedAnswerContent parseAnswerContent(String content) throws JsonProcessingException {
        return parseAnswerContent(content, true);
    }

    private ParsedAnswerContent parseAnswerContent(String content, boolean allowRawFallback) throws JsonProcessingException {
        try {
            JsonNode root = objectMapper.readTree(extractJsonObject(content));
            return new ParsedAnswerContent(root, hasText(text(root, "answer")) && root.path("evidence").isArray());
        } catch (IllegalArgumentException exception) {
            if (!allowRawFallback) {
                return new ParsedAnswerContent(objectMapper.createObjectNode(), false);
            }
            Map<String, Object> fallback = new LinkedHashMap<>();
            fallback.put("answer", content == null ? "" : content.strip());
            fallback.put("evidence", List.of());
            return new ParsedAnswerContent(objectMapper.valueToTree(fallback), false);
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

    private String localizeUserFacingText(String value) {
        if (value == null) {
            return null;
        }
        return localizeMetricUnits(value)
                .replace("attentionQuality", "주의집중 신뢰도")
                .replace("qualityLevel", "신뢰도 수준")
                .replace("qualityScore", "신뢰도 점수")
                .replace("low_confidence", "신뢰 낮음")
                .replace("low confidence", "신뢰 낮음")
                .replace("shouldExcludeFromTrend", "추세 해석 제외 권장")
                .replace("overallAccuracy", "전체 정답률")
                .replace("problemCount", "문항 수")
                .replace("correctCount", "정답 수")
                .replace("wrongCount", "오답 수")
                .replace("tooFastWrongCount", "빠른 오답 수")
                .replace("answerChangeCount", "답변 변경 횟수")
                .replace("wanderingRatio", "주의 분산 비율")
                .replace("drowsyRatio", "졸림 비율")
                .replace("maxAwayDurationMs", "최대 화면 이탈 시간")
                .replace("sessionGameId", "게임 회차 ID")
                .replace("domainCode", "영역 코드")
                .replace("ruleBasedRecommendation", "추천 기준")
                .replace("gameMetricSummary", "게임 지표 요약")
                .replace("compressionPolicy", "입력 축약 기준")
                .replace("focusedRatio", "집중 유지 비율")
                .replace("awayRatio", "화면 이탈 비율")
                .replace("avgDurationMs", "평균 반응시간")
                .replace("avgDuration", "평균 반응시간")
                .replace("accuracyDelta", "정답률 변화")
                .replace("focusedRatioDelta", "집중 유지 비율 변화")
                .replace("avgDurationMsDelta", "평균 반응시간 변화")
                .replace("bucketTrend", "구간별 추세")
                .replace("domainTrends", "영역별 추세")
                .replace("firstVsSecondHalf", "전반부와 후반부 비교")
                .replace("contextType", "질문 유형")
                .replace("RECENT_SUMMARY", "최근 요약")
                .replace("DATE_SUMMARY", "날짜별 요약")
                .replace("WRONG_PROBLEMS", "오답 분석")
                .replace("PERIOD_TREND", "기간 추세")
                .replace("GROWTH_COMPARISON", "성장 비교")
                .replace("LEVEL_RECOMMENDATION", "훈련 추천");
    }

    private String localizeMetricUnits(String value) {
        return MILLISECOND_VALUE_PATTERN.matcher(value).replaceAll(match -> {
            double milliseconds = Double.parseDouble(match.group(1));
            double seconds = milliseconds / 1000.0;
            return String.format(java.util.Locale.ROOT, "약 %.1f초", seconds);
        });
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

    private String readBody(InputStream inputStream) throws IOException {
        try (inputStream) {
            return new String(inputStream.readAllBytes(), StandardCharsets.UTF_8);
        }
    }

    private String contextType(Map<String, Object> context) {
        Object value = context == null ? null : context.get("contextType");
        return value == null ? "" : String.valueOf(value);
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

    private int utf8Bytes(String value) {
        return value == null ? 0 : value.getBytes(StandardCharsets.UTF_8).length;
    }

    private long elapsedMs(Instant startedAt, Instant endedAt) {
        return Duration.between(startedAt, endedAt).toMillis();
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

    private String statusKind(int statusCode, String responseBody) {
        if (isContextLengthError(responseBody)) {
            return "http_" + statusCode + "_context_length";
        }
        return "http_" + statusCode;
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

    private boolean hasActionStep(String value) {
        if (!hasText(value)) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("assign")
                || normalized.contains("maintain")
                || normalized.contains("raise")
                || normalized.contains("lower")
                || normalized.contains("adjust")
                || normalized.contains("observe")
                || normalized.contains("check")
                || normalized.contains("verify")
                || value.contains("배정")
                || value.contains("유지")
                || value.contains("상향")
                || value.contains("하향")
                || value.contains("조정")
                || value.contains("관찰")
                || value.contains("확인")
                || value.contains("검토");
    }

    private boolean hasEvidenceLinkedToAction(String answer, List<String> evidence) {
        if (!hasText(answer) || !hasActionStep(answer)) {
            return false;
        }
        if (evidence != null && !evidence.isEmpty()) {
            return true;
        }
        return hasMetricWording(answer);
    }

    private boolean hasDecisionLabel(String value) {
        if (!hasText(value)) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("maintain")
                || normalized.contains("raise")
                || normalized.contains("lower")
                || normalized.contains("observe")
                || normalized.contains("insufficient data")
                || value.contains("유지")
                || value.contains("상향")
                || value.contains("하향")
                || value.contains("관찰")
                || value.contains("데이터 부족")
                || value.contains("자료 부족")
                || value.contains("근거 부족")
                || value.contains("판단 보류");
    }

    private boolean hasLimitationStatement(String value) {
        if (!hasText(value)) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("insufficient")
                || normalized.contains("limited")
                || normalized.contains("not confirmed")
                || normalized.contains("cannot conclude")
                || value.contains("부족")
                || value.contains("제한")
                || value.contains("확인되지")
                || value.contains("단정")
                || value.contains("추가 데이터");
    }

    private boolean hasMonitoringTarget(String value) {
        if (!hasText(value)) {
            return false;
        }
        return hasActionStep(value) && (hasMetricWording(value)
                || value.contains("다음 세션")
                || value.contains("다음 회기")
                || value.contains("오답")
                || value.contains("반응 시간")
                || value.contains("정답률")
                || value.contains("주의")
                || value.contains("난이도"));
    }

    private boolean hasMetricWording(String value) {
        if (!hasText(value)) {
            return false;
        }
        String normalized = value.toLowerCase();
        return normalized.contains("accuracy")
                || normalized.contains("duration")
                || normalized.contains("score")
                || normalized.contains("ratio")
                || normalized.contains("count")
                || normalized.contains("difficulty")
                || normalized.contains("level")
                || value.contains("%")
                || value.contains("정답률")
                || value.contains("반응")
                || value.contains("점수")
                || value.contains("비율")
                || value.contains("개수")
                || value.contains("난이도")
                || value.contains("단계");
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

    private record ParsedAnswerContent(
            JsonNode root,
            boolean schemaValid
    ) {
    }
}

