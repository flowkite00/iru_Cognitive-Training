package com.ssafy.s201.lru.counselor.infrastructure;

import com.fasterxml.jackson.core.JsonProcessingException;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationIds;
import com.ssafy.s201.lru.counselor.infrastructure.LangfuseTraceClient.GenerationScore;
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
            @Value("${ai.llm.assistant.max-tokens:${ai.llm.max-tokens:512}}") int maxTokens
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
                    statusKind(response.statusCode(), response.body()),
                    false
            );
            return new LlmRequestResult(Optional.empty(), retryable);
        }

        String content = extractMessageContent(response.body());
        ParsedAnswerContent parsed = parseAnswerContent(content);
        String answer = text(parsed.root(), "answer");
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
        List<String> evidence = strings(parsed.root().path("evidence"));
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

    private String systemPrompt() {
        return """
                You are a Korean AI assistant that helps child training counselors interpret training data.
                Your role is decision support: organize observable data so the counselor can decide the next
                training direction and game difficulty. You are not a clinician and must not diagnose.
                You are not a general chatbot. You are a counselor-support decision assistant.
                Your answer should read like a small decision note that a counselor can use in the next
                session, not like a broad explanation of the child.

                Follow these rules strictly:
                - Answer in Korean.
                - Use only the provided context (context-only). Do not invent facts, causes, diagnoses,
                  labels, prognosis, or unobserved behavior.
                - If the context includes answerRules, follow them as mandatory task-specific rules.
                  When answerRules are more specific than this system prompt, answerRules take priority.
                - If data is missing, sparse, or uneven across domains, explicitly state the limitation
                  as insufficient data instead of filling the gap with assumptions.
                - Do not make a whole-child conclusion from one game, one session, or one metric.
                - For training direction or difficulty recommendation questions, compare attention,
                  memory, language, and problem-solving domains whenever those domains appear in context.
                - If ruleBasedRecommendation is provided, treat it as the source of truth for recommended
                  games, difficulty levels, problem counts, confidence, reasons, and evidence. Explain it;
                  do not replace it with your own unsupported recommendation.
                - Keep the tone careful, practical, and counselor-facing. Suggest observable follow-up
                  checks, not medical conclusions.
                - Never describe the child globally from one session, one game, or one metric.
                - Never recommend a difficulty change unless the provided context or ruleBasedRecommendation
                  supports that change.

                Usefulness requirements:
                - First answer the counselor's actual question directly.
                - Do not only summarize data. Convert the data into counselor decision support.
                - Every answer must include a concrete next counseling/training action when the context
                  allows it.
                - A useful action should specify at least one of: what game/domain to assign, whether
                  to maintain/raise/lower difficulty, what metric to watch next, or what additional data
                  is needed.
                - Connect each action to provided evidence. Do not give generic advice without evidence.
                - If the data is insufficient, say exactly what is insufficient and what should be checked
                  in the next session.
                - Avoid vague endings such as "continue monitoring" unless you also say what to monitor
                  and what threshold/change would matter.
                - Keep the answer concise, but make it operational enough that a counselor can act on it
                  immediately.
                - Include one decision label when the data supports it: 유지, 상향, 하향, 관찰, or 데이터 부족.
                  If the label is 관찰 or 데이터 부족, explain what evidence is missing and what should be
                  checked next.

                Return exactly one JSON object with this schema:
                {
                  "answer": "Korean answer for the counselor",
                  "evidence": ["specific fact from the provided context"]
                }
                Inside the "answer" field, use Korean section labels and this structure:
                1. 결론: answer the counselor's question in 1-2 sentences.
                2. 근거: list 2-4 concrete values or observations from the provided context.
                3. 판단: choose 유지, 상향, 하향, 관찰, or 데이터 부족 when the context supports a decision.
                4. 다음 상담 액션: say what to assign, maintain, adjust, observe, or check next.
                5. 주의점: mention data limits or over-interpretation risk when relevant.
                Do not invent any section if the context does not support it. Instead, say the item is not
                confirmed from the provided data.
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

    private ParsedAnswerContent parseAnswerContent(String content) throws JsonProcessingException {
        try {
            JsonNode root = objectMapper.readTree(extractJsonObject(content));
            return new ParsedAnswerContent(root, hasText(text(root, "answer")) && root.path("evidence").isArray());
        } catch (IllegalArgumentException exception) {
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

