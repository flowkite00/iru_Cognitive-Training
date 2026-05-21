package com.ssafy.s201.lru.counselor.application;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAssistantLlmClient;
import com.ssafy.s201.lru.counselor.infrastructure.AiAssistantLlmClient.AssistantLlmAnswer;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAssistantRepository;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAssistantRepository.ChildRecord;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAssistantRepository.WrongProblemRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantChatMessagesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantEvidenceResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantSessionResponse;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.auth.CurrentCounselorProvider;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.io.OutputStream;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;

@Service
public class CounselorAssistantService {

    private static final Logger log = LoggerFactory.getLogger(CounselorAssistantService.class);
    private static final int DEFAULT_RECENT_SESSION_LIMIT = 3;
    private static final int PERIOD_SESSION_LIMIT = 90;
    private static final int RECOMMENDATION_RECENT_SESSION_LIMIT = 5;
    private static final Pattern FULL_DATE_PATTERN = Pattern.compile("(20\\d{2})[-./](\\d{1,2})[-./](\\d{1,2})");
    private static final Pattern MONTH_DAY_PATTERN = Pattern.compile("(\\d{1,2})\\s*(?:월|[-./])\\s*(\\d{1,2})\\s*(?:일)?");

    private final CounselorAssistantRepository assistantRepository;
    private final AiAnalysisRepository aiAnalysisRepository;
    private final AttentionQualityService attentionQualityService;
    private final TrainingRecommendationService recommendationService;
    private final AiAssistantLlmClient llmClient;
    private final AiAssistantContextProperties llmContextProperties;
    private final AssistantIntentClassifier intentClassifier;
    private final ObjectMapper objectMapper;
    private final CurrentCounselorProvider currentCounselorProvider;
    private final AiAssistantChatHistoryService chatHistoryService;

    public CounselorAssistantService(
            CounselorAssistantRepository assistantRepository,
            AiAnalysisRepository aiAnalysisRepository,
            AttentionQualityService attentionQualityService,
            TrainingRecommendationService recommendationService,
            AiAssistantLlmClient llmClient,
            AiAssistantContextProperties llmContextProperties,
            AssistantIntentClassifier intentClassifier,
            ObjectMapper objectMapper,
            CurrentCounselorProvider currentCounselorProvider,
            AiAssistantChatHistoryService chatHistoryService
    ) {
        this.assistantRepository = assistantRepository;
        this.aiAnalysisRepository = aiAnalysisRepository;
        this.attentionQualityService = attentionQualityService;
        this.recommendationService = recommendationService;
        this.llmClient = llmClient;
        this.llmContextProperties = llmContextProperties;
        this.intentClassifier = intentClassifier;
        this.objectMapper = objectMapper;
        this.currentCounselorProvider = currentCounselorProvider;
        this.chatHistoryService = chatHistoryService;
    }

    public AssistantQueryResponse query(AssistantQueryRequest request, HttpServletRequest httpServletRequest) {
        validateRequest(request);
        Instant dbStartedAt = Instant.now();
        AuthenticatedCounselor counselor = currentCounselorProvider.get(httpServletRequest);
        ChildRecord child = resolveChild(request, counselor.counselorId());
        Optional<String> mismatchedChildName = mismatchedRequestedChildName(
                request,
                child,
                assistantRepository.findChildrenByCounselor(counselor.counselorId())
        );
        if (mismatchedChildName.isPresent()) {
            return childScopeMismatchResponse(child, mismatchedChildName.get());
        }
        LocalDate requestedDate = resolveRequestedDate(request);
        AssistantContextType contextType = resolveContextType(request, requestedDate);
        PeriodScope periodScope = contextType == AssistantContextType.PERIOD_TREND
                ? resolvePeriodScope(request)
                : null;
        List<SessionRecord> sessions = resolveSessions(child.childId(), requestedDate, contextType, periodScope);
        if (sessions.isEmpty()) {
            AssistantQueryResponse response = noSessionResponse(child, requestedDate, contextType, periodScope);
            saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
            return response;
        }

        List<SessionContext> contexts = contextType == AssistantContextType.PERIOD_TREND
                ? buildSessionContextsBatch(sessions)
                : sessions.stream().map(this::buildSessionContext).toList();
        List<AssistantEvidenceResponse> evidence = buildEvidence(contexts);
        Instant dbEndedAt = Instant.now();
        log.info(
                "AI assistant DB context loaded. childId={}, contextType={}, sessionCount={}, evidenceCount={}, startedAt={}, endedAt={}, elapsedMs={}",
                child.childId(),
                contextType.name(),
                sessions.size(),
                evidence.size(),
                dbStartedAt,
                dbEndedAt,
                elapsedMs(dbStartedAt, dbEndedAt)
        );
        if (contextType == AssistantContextType.LEVEL_RECOMMENDATION) {
            String answer = levelRecommendationAnswer(child, contexts);
            AssistantQueryResponse response = new AssistantQueryResponse(
                    answer,
                    evidence,
                    contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
                    contextType.name(),
                    periodScope == null ? null : periodScope.fromDate(),
                    periodScope == null ? null : periodScope.toDate(),
                    "rule_based"
            );
            saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
            return response;
        }

        Map<String, Object> llmContext = buildLlmContext(
                child,
                requestedDate,
                contextType,
                periodScope,
                request.question(),
                contexts,
                evidence
        );
        Optional<AssistantLlmAnswer> llmAnswer = llmClient.answer(request.question().trim(), llmContext);
        String answer = llmAnswer
                .map(AssistantLlmAnswer::answer)
                .orElseGet(() -> fallbackAnswerForContext(child, requestedDate, contextType, periodScope, contexts));
        String source = llmAnswer.isPresent() ? "llm" : "fallback";

        AssistantQueryResponse response = new AssistantQueryResponse(
                answer,
                evidence,
                contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
                contextType.name(),
                periodScope == null ? null : periodScope.fromDate(),
                periodScope == null ? null : periodScope.toDate(),
                source
        );
        saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
        return response;
    }

    public AssistantQueryResponse query(
            long childId,
            AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return query(scopedRequest(childId, request), httpServletRequest);
    }

    public AssistantChatMessagesResponse getChatMessages(
            long childId,
            HttpServletRequest httpServletRequest
    ) {
        if (childId <= 0) {
            throw validationError("childId", "must_be_positive");
        }
        AuthenticatedCounselor counselor = currentCounselorProvider.get(httpServletRequest);
        ChildRecord child = assistantRepository.findChildById(childId, counselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "childId", childId));
        return new AssistantChatMessagesResponse(
                child.childId(),
                chatHistoryService.findMessages(counselor.counselorId(), child.childId())
        );
    }

    private AssistantQueryRequest scopedRequest(long childId, AssistantQueryRequest request) {
        if (request == null) {
            throw validationError("body", "required");
        }
        if (childId <= 0) {
            throw validationError("childId", "must_be_positive");
        }
        return new AssistantQueryRequest(
                childId,
                null,
                request.date(),
                request.contextType(),
                request.fromDate(),
                request.toDate(),
                request.question()
        );
    }

    private void saveChatExchange(
            long counselorId,
            long childId,
            String question,
            AssistantQueryResponse response
    ) {
        if (response == null) {
            return;
        }
        chatHistoryService.saveExchange(
                counselorId,
                childId,
                question,
                response.answer(),
                response.evidence(),
                response.source()
        );
    }

    private void validateRequest(AssistantQueryRequest request) {
        if (request == null) {
            throw validationError("body", "required");
        }
        if (request.childId() == null && !hasText(request.childName())) {
            throw validationError("childId", "required_without_childName");
        }
        if (!hasText(request.question())) {
            throw validationError("question", "required");
        }
        if (request.question().trim().length() > llmContextProperties.maxQuestionLength()) {
            throw validationError("question", "too_long");
        }
        if ((request.fromDate() == null) != (request.toDate() == null)) {
            throw validationError("fromDate", "fromDate_and_toDate_must_be_used_together");
        }
        if (request.fromDate() != null && request.fromDate().isAfter(request.toDate())) {
            throw validationError("fromDate", "must_be_before_or_equal_to_toDate");
        }
        if (request.fromDate() != null && ChronoUnit.DAYS.between(request.fromDate(), request.toDate()) > 366) {
            throw validationError("toDate", "period_too_long");
        }
    }

    private ChildRecord resolveChild(AssistantQueryRequest request, long counselorId) {
        if (request.childId() != null) {
            if (request.childId() <= 0) {
                throw validationError("childId", "must_be_positive");
            }
            return assistantRepository.findChildById(request.childId(), counselorId)
                    .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "childId", request.childId()));
        }

        String childName = request.childName().trim();
        List<ChildRecord> children = assistantRepository.findChildrenByName(childName, counselorId);
        if (children.isEmpty()) {
            throw notFound("CHILD_NOT_FOUND", "childName", childName);
        }
        if (children.size() > 1) {
            throw validationError("childId", "required_for_duplicate_child_name");
        }
        return children.get(0);
    }

    private Optional<String> mismatchedRequestedChildName(
            AssistantQueryRequest request,
            ChildRecord child,
            List<ChildRecord> assignedChildren
    ) {
        return assignedChildNameMentionedInQuestion(request.question(), child, assignedChildren);
    }

    private Optional<String> assignedChildNameMentionedInQuestion(
            String question,
            ChildRecord dashboardChild,
            List<ChildRecord> assignedChildren
    ) {
        if (!hasText(question) || assignedChildren == null || assignedChildren.isEmpty()) {
            return Optional.empty();
        }

        String normalizedQuestion = question.replaceAll("\\s+", "");
        return assignedChildren.stream()
                .filter(assignedChild -> !assignedChild.childId().equals(dashboardChild.childId()))
                .map(ChildRecord::name)
                .filter(this::hasText)
                .filter(assignedChildName -> normalizedQuestion.contains(normalizeChildName(assignedChildName)))
                .findFirst();
    }

    private String normalizeChildName(String value) {
        if (value == null) {
            return "";
        }
        String normalized = value.replaceAll("\\s+", "").trim();
        while (normalized.length() > 2 && normalized.matches(".*[의은는이가을를]$")) {
            normalized = normalized.substring(0, normalized.length() - 1);
        }
        return normalized;
    }

    private LocalDate resolveRequestedDate(AssistantQueryRequest request) {
        if (request.date() != null) {
            return request.date();
        }
        return extractDateFromQuestion(request.question()).orElse(null);
    }

    private Optional<LocalDate> extractDateFromQuestion(String question) {
        Matcher fullDateMatcher = FULL_DATE_PATTERN.matcher(question);
        if (fullDateMatcher.find()) {
            return date(
                    integer(fullDateMatcher.group(1)),
                    integer(fullDateMatcher.group(2)),
                    integer(fullDateMatcher.group(3))
            );
        }

        Matcher monthDayMatcher = MONTH_DAY_PATTERN.matcher(question);
        if (monthDayMatcher.find()) {
            return date(
                    LocalDate.now().getYear(),
                    integer(monthDayMatcher.group(1)),
                    integer(monthDayMatcher.group(2))
            );
        }

        return Optional.empty();
    }

    private Optional<LocalDate> date(int year, int month, int day) {
        try {
            return Optional.of(LocalDate.of(year, month, day));
        } catch (DateTimeException exception) {
            return Optional.empty();
        }
    }

    private int integer(String value) {
        return Integer.parseInt(value);
    }

    private AssistantContextType resolveContextType(AssistantQueryRequest request, LocalDate requestedDate) {
        if (request.fromDate() != null && request.toDate() != null && !hasText(request.contextType())) {
            return AssistantContextType.PERIOD_TREND;
        }
        if (!hasText(request.contextType())) {
            return intentClassifier.classify(request.question(), requestedDate);
        }
        try {
            String normalized = request.contextType()
                    .trim()
                    .replace('-', '_')
                    .toUpperCase();
            return AssistantContextType.valueOf(normalized);
        } catch (IllegalArgumentException exception) {
            throw validationError("contextType", "unsupported");
        }
    }

    private List<SessionRecord> resolveSessions(
            long childId,
            LocalDate date,
            AssistantContextType contextType,
            PeriodScope periodScope
    ) {
        if (contextType == AssistantContextType.DATE_SUMMARY && date != null) {
            return assistantRepository.findCompletedSessionsOnDate(childId, date);
        }

        if (contextType == AssistantContextType.PERIOD_TREND) {
            return assistantRepository.findCompletedSessionsBetween(
                    childId,
                    periodScope.fromDate(),
                    periodScope.toDate(),
                    PERIOD_SESSION_LIMIT
            );
        }

        if (contextType == AssistantContextType.GROWTH_COMPARISON) {
            List<SessionRecord> sessions = new ArrayList<>();
            assistantRepository.findFirstCompletedSession(childId).ifPresent(sessions::add);
            assistantRepository.findRecentCompletedSessions(childId, 1).stream()
                    .filter(session -> sessions.stream()
                            .noneMatch(existing -> existing.trainingSessionId().equals(session.trainingSessionId())))
                    .forEach(sessions::add);
            return List.copyOf(sessions);
        }

        if (date != null) {
            return assistantRepository.findCompletedSessionsOnDate(childId, date);
        }
        return assistantRepository.findRecentCompletedSessions(childId, DEFAULT_RECENT_SESSION_LIMIT);
    }

    private SessionContext buildSessionContext(SessionRecord session) {
        List<GameMetricRecord> gameMetrics = aiAnalysisRepository.findGameMetrics(session.trainingSessionId());
        Optional<AttentionSummaryRecord> attentionSummary =
                aiAnalysisRepository.findAttentionSummary(session.trainingSessionId());
        Optional<AttentionWindowQualityRecord> windowQuality =
                aiAnalysisRepository.findAttentionWindowQuality(session.trainingSessionId());
        AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                session.trainingSessionId(),
                attentionSummary,
                windowQuality
        );
        return new SessionContext(session, gameMetrics, attentionSummary, attentionQuality);
    }

    private List<SessionContext> buildSessionContextsBatch(List<SessionRecord> sessions) {
        if (sessions == null || sessions.isEmpty()) {
            return List.of();
        }

        List<Long> sessionIds = sessions.stream()
                .map(SessionRecord::trainingSessionId)
                .toList();
        Map<Long, List<GameMetricRecord>> gameMetricsBySession =
                aiAnalysisRepository.findGameMetricsBySessionIds(sessionIds);
        Map<Long, AttentionSummaryRecord> summariesBySession =
                aiAnalysisRepository.findAttentionSummariesBySessionIds(sessionIds);
        Map<Long, AttentionWindowQualityRecord> qualitiesBySession =
                aiAnalysisRepository.findAttentionWindowQualitiesBySessionIds(sessionIds);

        return sessions.stream()
                .map(session -> {
                    Optional<AttentionSummaryRecord> attentionSummary =
                            Optional.ofNullable(summariesBySession.get(session.trainingSessionId()));
                    Optional<AttentionWindowQualityRecord> windowQuality =
                            Optional.ofNullable(qualitiesBySession.get(session.trainingSessionId()));
                    AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                            session.trainingSessionId(),
                            attentionSummary,
                            windowQuality
                    );
                    return new SessionContext(
                            session,
                            gameMetricsBySession.getOrDefault(session.trainingSessionId(), List.of()),
                            attentionSummary,
                            attentionQuality
                    );
                })
                .toList();
    }

    private Map<String, Object> buildLlmContext(
            ChildRecord child,
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope,
            String question,
            List<SessionContext> contexts,
            List<AssistantEvidenceResponse> evidence
    ) {
        Map<String, Object> context = new LinkedHashMap<>();
        Map<String, Object> childPayload = new LinkedHashMap<>();
        childPayload.put("childId", child.childId());
        childPayload.put("name", child.name());
        childPayload.put("age", child.age());
        context.put("question", question);
        context.put("contextType", contextType.name());
        context.put("child", childPayload);
        context.put("scope", scopePayload(requestedDate, contextType, periodScope, contexts));
        context.put("evidence", evidence.stream().limit(llmContextProperties.evidenceLimit()).toList());
        List<SessionContext> sessionRefs = contextType == AssistantContextType.PERIOD_TREND
                ? sampledContexts(contexts, llmContextProperties.periodSessionLimit())
                : contexts;
        context.put("sessions", sessionRefs.stream()
                .map(contextItem -> sessionRefPayload(contextItem.session()))
                .toList());
        context.put("compression", compressionPolicy(contextType, contexts.size(), sessionRefs.size()));
        context.put("data", contextData(child, requestedDate, contextType, periodScope, contexts));
        context.put("answerRules", answerRules(contextType));
        return context;
    }

    private Map<String, Object> scopePayload(
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope,
            List<SessionContext> contexts
    ) {
        Map<String, Object> scope = new LinkedHashMap<>();
        scope.put("basis", "completed_training_sessions");
        scope.put("requestedDate", requestedDate);
        scope.put("mode", contextType.name().toLowerCase());
        if (contextType == AssistantContextType.PERIOD_TREND) {
            scope.put("from", periodScope.fromDate());
            scope.put("to", periodScope.toDate());
            scope.put("bucket", periodScope.bucket());
            int includedSessionCount = Math.min(contexts.size(), llmContextProperties.periodSessionLimit());
            scope.put("includedSessionCount", includedSessionCount);
            scope.put("omittedSessionCount", Math.max(0, contexts.size() - includedSessionCount));
            scope.put("detailPolicy", "Use bucketTrend and firstVsSecondHalf for long-period explanation. Use sampleSessions only as examples, not as every session.");
        }
        scope.put("sessionCount", contexts.size());
        return scope;
    }

    private Map<String, Object> contextData(
            ChildRecord child,
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope,
            List<SessionContext> contexts
    ) {
        return switch (contextType) {
            case WRONG_PROBLEMS -> wrongProblemData(child, contexts);
            case PERIOD_TREND -> periodTrendData(periodScope, contexts);
            case GROWTH_COMPARISON -> growthComparisonData(contexts);
            case LEVEL_RECOMMENDATION -> levelRecommendationData(child, contexts);
            case DATE_SUMMARY -> dateSummaryData(requestedDate, contexts);
            case RECENT_SUMMARY -> recentSummaryData(contexts);
        };
    }

    private Map<String, Object> recentSummaryData(List<SessionContext> contexts) {
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("summary", aggregateSummary(contexts));
        data.put("sessionSummaries", contexts.stream().map(this::compactSessionPayload).toList());
        data.put("domainSummaries", aggregateDomainMetrics(contexts));
        return data;
    }

    private Map<String, Object> dateSummaryData(LocalDate requestedDate, List<SessionContext> contexts) {
        Map<String, Object> data = recentSummaryData(contexts);
        data.put("date", requestedDate);
        return data;
    }

    private Map<String, Object> wrongProblemData(ChildRecord child, List<SessionContext> contexts) {
        List<Long> sessionIds = contexts.stream()
                .map(context -> context.session().trainingSessionId())
                .toList();
        List<WrongProblemRecord> wrongProblems = assistantRepository.findWrongProblems(
                child.childId(),
                sessionIds,
                llmContextProperties.wrongProblemLimit()
        );

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("sessions", contexts.stream().map(this::compactSessionPayload).toList());
        data.put("summary", Map.of(
                "wrongProblemCount", wrongProblems.size(),
                "tooFastWrongCount", wrongProblems.stream()
                        .filter(problem -> problem.durationMs() != null && problem.durationMs() <= 200)
                        .count(),
                "answerChangedWrongCount", wrongProblems.stream()
                        .filter(problem -> safeInt(problem.answerChangeCount()) > 0)
                        .count()
        ));
        data.put("wrongProblems", wrongProblems.stream().map(this::wrongProblemPayload).toList());
        return data;
    }

    private Map<String, Object> periodTrendData(PeriodScope periodScope, List<SessionContext> contexts) {
        List<SessionContext> trendContexts = sampledContexts(contexts, llmContextProperties.periodSessionLimit());
        Map<String, Object> data = new LinkedHashMap<>();
        data.put("period", Map.of(
                "from", periodScope.fromDate(),
                "to", periodScope.toDate(),
                "bucket", periodScope.bucket()
        ));
        data.put("sessionCount", contexts.size());
        data.put("includedSessionCount", trendContexts.size());
        data.put("bucketTrend", periodBucketTrend(periodScope, contexts));
        data.put("sampleSessions", trendContexts.stream().map(this::trendSessionPayload).toList());
        data.put("domainTrends", aggregateDomainMetrics(contexts));
        data.put("firstVsSecondHalf", firstVsSecondHalf(contexts));
        return data;
    }

    private Map<String, Object> growthComparisonData(List<SessionContext> contexts) {
        Map<String, Object> data = new LinkedHashMap<>();
        if (contexts.isEmpty()) {
            data.put("comparisonAvailable", false);
            return data;
        }
        SessionContext first = contexts.get(0);
        SessionContext latest = contexts.get(contexts.size() - 1);
        Map<String, Object> firstPayload = compactSessionPayload(first);
        Map<String, Object> latestPayload = compactSessionPayload(latest);

        data.put("comparisonAvailable", contexts.size() >= 2);
        data.put("firstSession", firstPayload);
        data.put("latestSession", latestPayload);
        Map<String, Object> growth = new LinkedHashMap<>();
        growth.put("accuracyDelta", delta(overallAccuracy(first), overallAccuracy(latest)));
        growth.put("focusedRatioDelta", delta(
                first.attentionSummary().map(AttentionSummaryRecord::focusedRatio).orElse(null),
                latest.attentionSummary().map(AttentionSummaryRecord::focusedRatio).orElse(null)
        ));
        growth.put("avgDurationMsDelta", delta(overallAvgDuration(first), overallAvgDuration(latest)));
        data.put("growth", growth);
        data.put("caution", "Game mix may differ between first and latest sessions, so compare as a trend reference.");
        return data;
    }

    private Map<String, Object> levelRecommendationData(ChildRecord child, List<SessionContext> contexts) {
        AttentionQualityResponse attentionQuality = contexts.isEmpty()
                ? attentionQualityService.evaluate(null, Optional.empty(), Optional.empty())
                : contexts.get(0).attentionQuality();
        TrainingRecommendationResponse recommendation = recommendationService.recommend(
                child.childId(),
                aiAnalysisRepository.findRecentGameMetrics(child.childId(), RECOMMENDATION_RECENT_SESSION_LIMIT),
                aiAnalysisRepository.findActiveGames(),
                attentionQuality
        );

        Map<String, Object> data = new LinkedHashMap<>();
        data.put("recentPerformance", contexts.stream().map(this::compactSessionPayload).toList());
        data.put("ruleBasedRecommendation", recommendation);
        data.put("instruction", "ruleBasedRecommendation을 기준으로 삼으세요. 영역별 추천 항목을 모두 설명하고, 최대 난이도를 넘는 수준을 만들지 마세요. 여러 영역의 데이터가 있으면 낮은 점수의 게임 하나에만 집중하지 마세요.");
        return data;
    }

    private List<String> answerRules(AssistantContextType contextType) {
        List<String> rules = new ArrayList<>(List.of(
                "제공된 데이터만 사용하고 진단, 원인 추정, 확인되지 않은 사실은 말하지 마세요.",
                "질문에 먼저 답한 뒤 근거와 다음 액션을 제시하세요.",
                "각 액션은 근거와 연결하고, 관찰이 필요하면 확인할 지표를 말하세요.",
                "데이터가 부족하면 무엇이 부족하고 다음에 무엇을 수집해야 하는지 말하세요.",
                "가능하면 판단 라벨을 하나 사용하세요: 유지, 상향, 하향, 관찰, 데이터 부족.",
                "답변과 근거의 사용자에게 보이는 문구는 모두 한국어로 작성하세요."
        ));
        if (contextType == AssistantContextType.RECENT_SUMMARY || contextType == AssistantContextType.DATE_SUMMARY) {
            rules.add("근거가 있는 관찰값만 사용해 강점과 보완 영역을 요약하세요.");
            rules.add("강화할 부분, 다음 확인 지표, 난이도 유지 또는 검토 여부로 마무리하세요.");
        }
        if (contextType == AssistantContextType.WRONG_PROBLEMS) {
            rules.add("오답은 영역, 게임, 난이도, 반응 시간, 문항 유형 같은 관찰 가능한 패턴으로 묶으세요.");
            rules.add("같은 유형 재시도, 난이도 하향, 설명 추가, 반응 시간 관찰 중 하나의 복습 액션으로 마무리하세요.");
        }
        if (contextType == AssistantContextType.PERIOD_TREND) {
            rules.add("bucketTrend와 firstVsSecondHalf를 사용하고 모든 회차를 개별 검토했다고 말하지 마세요.");
            rules.add("추세를 유지, 조정, 관찰 중 하나로 풀고 다음 확인 지표를 말하세요.");
        }
        if (contextType == AssistantContextType.GROWTH_COMPARISON) {
            rules.add("첫 회차와 최근 회차를 구체적인 변화량으로 비교하고 게임 구성 차이에 따른 불확실성을 분리하세요.");
            rules.add("변화가 안정적인지 확인할 액션 하나로 마무리하세요.");
        }
        if (contextType == AssistantContextType.LEVEL_RECOMMENDATION) {
            rules.add("data.ruleBasedRecommendation을 기준으로 삼고 그 추천과 충돌하지 마세요.");
            rules.add("가장 낮은 게임이나 영역 하나만이 아니라 모든 추천 항목을 언급하세요.");
            rules.add("각 항목에는 가능한 경우 게임명, 추천 난이도, 문항 수, 신뢰도, 이유, 근거를 포함하세요.");
            rules.add("영역 데이터가 없으면 추정하지 말고 데이터 부족이라고 말하세요.");
            rules.add("배정 계획, 관찰할 지표, 난이도를 다시 검토할 조건으로 마무리하세요.");
        }
        return List.copyOf(rules);
    }

    private Map<String, Object> compactSessionPayload(SessionContext context) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", sessionRefPayload(context.session()));
        payload.put("overallAccuracy", overallAccuracy(context));
        payload.put("avgDurationMs", overallAvgDuration(context));
        payload.put("problemCount", context.gameMetrics().stream()
                .map(GameMetricRecord::problemCount)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum());
        payload.put("tooFastWrongCount", context.gameMetrics().stream()
                .map(GameMetricRecord::tooFastWrongCount)
                .filter(value -> value != null)
                .mapToInt(Integer::intValue)
                .sum());
        payload.put("attentionSummary", context.attentionSummary()
                .map(this::attentionSummaryPayload)
                .orElse(null));
        payload.put("attentionQuality", attentionQualityPayload(context.attentionQuality()));
        payload.put("gameMetrics", context.gameMetrics().stream()
                .map(this::gameMetricPayload)
                .limit(llmContextProperties.gameMetricLimit())
                .toList());
        return payload;
    }

    private Map<String, Object> wrongProblemPayload(WrongProblemRecord problem) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("problemResultId", problem.problemResultId());
        payload.put("trainingSessionId", problem.trainingSessionId());
        payload.put("sessionGameId", problem.sessionGameId());
        payload.put("problemId", problem.problemId());
        payload.put("gameId", problem.gameId());
        payload.put("domainName", problem.domainName());
        payload.put("gameName", problem.gameName());
        Map<String, Object> problemDetail = new LinkedHashMap<>();
        problemDetail.put("title", truncateText(problem.problemTitle()));
        problemDetail.put("stemText", truncateText(problem.stemText()));
        problemDetail.put("questionText", truncateText(problem.questionText()));
        problemDetail.put("instructionText", truncateText(problem.instructionText()));
        problemDetail.put("difficultyLevel", problem.difficultyLevel());
        problemDetail.put("choices", choicesPayload(problem.choicesJson()));
        payload.put("problem", problemDetail);
        payload.put("selectedAnswer", truncateText(problem.selectedAnswer()));
        payload.put("durationMs", problem.durationMs());
        payload.put("answerChangeCount", problem.answerChangeCount());
        payload.put("createdAt", problem.createdAt());
        payload.put("pattern", problem.durationMs() != null && problem.durationMs() <= 200
                ? "TOO_FAST_WRONG"
                : safeInt(problem.answerChangeCount()) > 0 ? "ANSWER_CHANGED_WRONG" : "WRONG");
        return payload;
    }

    private Map<String, Object> compressionPolicy(
            AssistantContextType contextType,
            int totalSessionCount,
            int includedSessionCount
    ) {
        Map<String, Object> compression = new LinkedHashMap<>();
        compression.put("rawAssetsIncluded", false);
        compression.put("rawResultPayloadIncluded", false);
        compression.put("totalSessionCount", totalSessionCount);
        compression.put("includedSessionCount", includedSessionCount);
        compression.put("omittedSessionCount", Math.max(0, totalSessionCount - includedSessionCount));
        compression.put("evidenceLimit", llmContextProperties.evidenceLimit());
        compression.put("textFieldLimit", llmContextProperties.textFieldLimit());
        compression.put("choiceLimit", llmContextProperties.choiceLimit());
        compression.put("wrongProblemLimit", llmContextProperties.wrongProblemLimit());
        compression.put("gameMetricLimitPerSession", llmContextProperties.gameMetricLimit());
        if (contextType == AssistantContextType.PERIOD_TREND) {
            compression.put("periodSessionSampling", "evenly_sampled_representative_sessions");
            compression.put("periodSummarySource", "bucketTrend, domainTrends, firstVsSecondHalf");
        }
        compression.put("note", "Large raw assets and result JSON are omitted. Use only provided metrics, summaries, and truncated problem text.");
        return compression;
    }

    private Map<String, Object> sessionRefPayload(SessionRecord session) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("trainingSessionId", session.trainingSessionId());
        payload.put("measuredAt", session.measuredAt());
        payload.put("status", session.status());
        return payload;
    }

    private Map<String, Object> attentionSummaryPayload(AttentionSummaryRecord summary) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("avgEngagementScore", summary.avgEngagementScore());
        payload.put("focusedRatio", summary.focusedRatio());
        payload.put("wanderingRatio", summary.wanderingRatio());
        payload.put("drowsyRatio", summary.drowsyRatio());
        payload.put("awayRatio", summary.awayRatio());
        payload.put("maxAwayDurationMs", summary.maxAwayDurationMs());
        payload.put("totalAwayDurationMs", summary.totalAwayDurationMs());
        return payload;
    }

    private Map<String, Object> attentionQualityPayload(AttentionQualityResponse attentionQuality) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("qualityScore", attentionQuality.qualityScore());
        payload.put("qualityLevel", attentionQuality.qualityLevel());
        payload.put("shouldExcludeFromTrend", attentionQuality.shouldExcludeFromTrend());
        return payload;
    }

    private Map<String, Object> trendSessionPayload(SessionContext context) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", sessionRefPayload(context.session()));
        payload.put("overallAccuracy", overallAccuracy(context));
        payload.put("avgDurationMs", overallAvgDuration(context));
        payload.put("focusedRatio", context.attentionSummary()
                .map(AttentionSummaryRecord::focusedRatio)
                .orElse(null));
        payload.put("awayRatio", context.attentionSummary()
                .map(AttentionSummaryRecord::awayRatio)
                .orElse(null));
        payload.put("attentionQuality", attentionQualityPayload(context.attentionQuality()));
        return payload;
    }

    private Map<String, Object> gameMetricPayload(GameMetricRecord metric) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("domainName", metric.domainName());
        payload.put("gameName", metric.gameName());
        payload.put("problemCount", metric.problemCount());
        payload.put("accuracy", metric.accuracy());
        payload.put("avgDurationMs", metric.avgDurationMs());
        payload.put("answerChangeCount", metric.answerChangeCount());
        payload.put("tooFastWrongCount", metric.tooFastWrongCount());
        return payload;
    }

    private List<SessionContext> sampledContexts(List<SessionContext> contexts, int limit) {
        if (contexts.size() <= limit) {
            return contexts;
        }

        List<SessionContext> sampled = new ArrayList<>();
        int lastIndex = -1;
        for (int index = 0; index < limit; index++) {
            int sourceIndex = (int) Math.round(index * (contexts.size() - 1) / (double) (limit - 1));
            if (sourceIndex != lastIndex) {
                sampled.add(contexts.get(sourceIndex));
                lastIndex = sourceIndex;
            }
        }
        return List.copyOf(sampled);
    }

    private Object choicesPayload(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(rawJson);
            if (!node.isArray()) {
                return truncateText(rawJson);
            }
            List<Map<String, Object>> choices = new ArrayList<>();
            for (JsonNode choice : node) {
                if (choices.size() >= llmContextProperties.choiceLimit()) {
                    break;
                }
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("choiceNo", choice.path("choiceNo").isNumber() ? choice.path("choiceNo").asInt() : null);
                item.put("choiceText", truncateText(choice.path("choiceText").asText(null)));
                item.put("isCorrect", choice.path("isCorrect").isBoolean()
                        ? choice.path("isCorrect").asBoolean()
                        : choice.path("isCorrect").isNumber() ? choice.path("isCorrect").asInt() : null);
                choices.add(item);
            }
            return choices;
        } catch (IOException exception) {
            return truncateText(rawJson);
        }
    }

    private String truncateText(String value) {
        if (value == null) {
            return null;
        }
        String normalized = value.replaceAll("\\s+", " ").trim();
        if (normalized.length() <= llmContextProperties.textFieldLimit()) {
            return normalized;
        }
        return normalized.substring(0, llmContextProperties.textFieldLimit()) + "...";
    }

    private List<Map<String, Object>> periodBucketTrend(PeriodScope periodScope, List<SessionContext> contexts) {
        Map<String, List<SessionContext>> buckets = new LinkedHashMap<>();
        for (SessionContext context : contexts) {
            String key = periodBucketKey(periodScope, context.session());
            buckets.computeIfAbsent(key, ignored -> new ArrayList<>()).add(context);
        }

        return buckets.entrySet().stream()
                .map(entry -> {
                    List<SessionContext> bucketContexts = entry.getValue();
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("bucket", entry.getKey());
                    item.put("sessionCount", bucketContexts.size());
                    item.put("avgAccuracy", average(bucketContexts.stream().map(this::overallAccuracy).toList()));
                    item.put("avgDurationMs", average(bucketContexts.stream().map(this::overallAvgDuration).toList()));
                    item.put("avgFocusedRatio", average(bucketContexts.stream()
                            .map(context -> context.attentionSummary()
                                    .map(AttentionSummaryRecord::focusedRatio)
                                    .orElse(null))
                            .toList()));
                    item.put("avgAwayRatio", average(bucketContexts.stream()
                            .map(context -> context.attentionSummary()
                                    .map(AttentionSummaryRecord::awayRatio)
                                    .orElse(null))
                            .toList()));
                    item.put("firstSessionAt", bucketContexts.get(0).session().measuredAt());
                    item.put("lastSessionAt", bucketContexts.get(bucketContexts.size() - 1).session().measuredAt());
                    return item;
                })
                .toList();
    }

    private String periodBucketKey(PeriodScope periodScope, SessionRecord session) {
        if (session.measuredAt() == null) {
            return "unknown";
        }
        LocalDate measuredDate = session.measuredAt().toLocalDate();
        if ("week".equals(periodScope.bucket())) {
            LocalDate weekStart = measuredDate.minusDays(measuredDate.getDayOfWeek().getValue() - 1L);
            return weekStart.toString();
        }
        return measuredDate.getYear() + "-" + String.format("%02d", measuredDate.getMonthValue());
    }

    private Map<String, Object> aggregateSummary(List<SessionContext> contexts) {
        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("sessionCount", contexts.size());
        summary.put("avgAccuracy", average(contexts.stream().map(this::overallAccuracy).toList()));
        summary.put("avgDurationMs", average(contexts.stream().map(this::overallAvgDuration).toList()));
        summary.put("avgFocusedRatio", average(contexts.stream()
                .map(context -> context.attentionSummary().map(AttentionSummaryRecord::focusedRatio).orElse(null))
                .toList()));
        summary.put("avgAwayRatio", average(contexts.stream()
                .map(context -> context.attentionSummary().map(AttentionSummaryRecord::awayRatio).orElse(null))
                .toList()));
        return summary;
    }

    private List<Map<String, Object>> aggregateDomainMetrics(List<SessionContext> contexts) {
        Map<String, List<GameMetricRecord>> byDomain = new LinkedHashMap<>();
        for (SessionContext context : contexts) {
            for (GameMetricRecord metric : context.gameMetrics()) {
                String key = label(metric.domainName(), null);
                byDomain.computeIfAbsent(key, ignored -> new ArrayList<>()).add(metric);
            }
        }

        return byDomain.entrySet().stream()
                .map(entry -> {
                    Map<String, Object> item = new LinkedHashMap<>();
                    item.put("domainName", entry.getKey());
                    item.put("avgAccuracy", average(entry.getValue().stream().map(GameMetricRecord::accuracy).toList()));
                    item.put("avgDurationMs", average(entry.getValue().stream().map(GameMetricRecord::avgDurationMs).toList()));
                    item.put("problemCount", entry.getValue().stream()
                            .map(GameMetricRecord::problemCount)
                            .filter(value -> value != null)
                            .mapToInt(Integer::intValue)
                            .sum());
                    item.put("tooFastWrongCount", entry.getValue().stream()
                            .map(GameMetricRecord::tooFastWrongCount)
                            .filter(value -> value != null)
                            .mapToInt(Integer::intValue)
                            .sum());
                    return item;
                })
                .toList();
    }

    private Map<String, Object> firstVsSecondHalf(List<SessionContext> contexts) {
        Map<String, Object> comparison = new LinkedHashMap<>();
        if (contexts.size() < 2) {
            comparison.put("available", false);
            comparison.put("reason", "not_enough_sessions");
            return comparison;
        }

        int split = Math.max(1, contexts.size() / 2);
        List<SessionContext> firstHalf = contexts.subList(0, split);
        List<SessionContext> secondHalf = contexts.subList(split, contexts.size());
        Double firstAccuracy = average(firstHalf.stream().map(this::overallAccuracy).toList());
        Double secondAccuracy = average(secondHalf.stream().map(this::overallAccuracy).toList());
        Double firstDuration = average(firstHalf.stream().map(this::overallAvgDuration).toList());
        Double secondDuration = average(secondHalf.stream().map(this::overallAvgDuration).toList());
        Double firstFocusedRatio = average(firstHalf.stream()
                .map(context -> context.attentionSummary()
                        .map(AttentionSummaryRecord::focusedRatio)
                        .orElse(null))
                .toList());
        Double secondFocusedRatio = average(secondHalf.stream()
                .map(context -> context.attentionSummary()
                        .map(AttentionSummaryRecord::focusedRatio)
                        .orElse(null))
                .toList());
        Double firstAwayRatio = average(firstHalf.stream()
                .map(context -> context.attentionSummary()
                        .map(AttentionSummaryRecord::awayRatio)
                        .orElse(null))
                .toList());
        Double secondAwayRatio = average(secondHalf.stream()
                .map(context -> context.attentionSummary()
                        .map(AttentionSummaryRecord::awayRatio)
                        .orElse(null))
                .toList());

        comparison.put("available", true);
        comparison.put("firstHalfSessionCount", firstHalf.size());
        comparison.put("secondHalfSessionCount", secondHalf.size());
        comparison.put("firstHalfAccuracy", firstAccuracy);
        comparison.put("secondHalfAccuracy", secondAccuracy);
        comparison.put("deltaAccuracy", delta(firstAccuracy, secondAccuracy));
        comparison.put("firstHalfAvgDurationMs", firstDuration);
        comparison.put("secondHalfAvgDurationMs", secondDuration);
        comparison.put("deltaAvgDurationMs", delta(firstDuration, secondDuration));
        comparison.put("firstHalfFocusedRatio", firstFocusedRatio);
        comparison.put("secondHalfFocusedRatio", secondFocusedRatio);
        comparison.put("deltaFocusedRatio", delta(firstFocusedRatio, secondFocusedRatio));
        comparison.put("firstHalfAwayRatio", firstAwayRatio);
        comparison.put("secondHalfAwayRatio", secondAwayRatio);
        comparison.put("deltaAwayRatio", delta(firstAwayRatio, secondAwayRatio));
        return comparison;
    }

    private PeriodScope resolvePeriodScope(AssistantQueryRequest request) {
        if (request.fromDate() != null && request.toDate() != null) {
            long days = ChronoUnit.DAYS.between(request.fromDate(), request.toDate());
            return new PeriodScope(request.fromDate(), request.toDate(), days <= 45 ? "week" : "month");
        }
        return resolvePeriodScope(request.question());
    }

    private PeriodScope resolvePeriodScope(String question) {
        String normalized = question == null ? "" : question.trim().toLowerCase();
        LocalDate toDate = LocalDate.now();
        if (normalized.contains("한 달") || normalized.contains("한달") || normalized.contains("1개월")) {
            return new PeriodScope(toDate.minusMonths(1), toDate, "week");
        }
        return new PeriodScope(toDate.minusMonths(3), toDate, "month");
    }

    private List<AssistantEvidenceResponse> buildEvidence(List<SessionContext> contexts) {
        List<AssistantEvidenceResponse> evidence = new ArrayList<>();
        for (SessionContext context : contexts) {
            SessionRecord session = context.session();
            context.attentionSummary().ifPresent(summary -> {
                evidence.add(evidence("평균 참여도", rounded(summary.avgEngagementScore()), session));
                evidence.add(evidence("집중 유지 비율", percentRatio(summary.focusedRatio()), session));
                evidence.add(evidence("화면 이탈 비율", percentRatio(summary.awayRatio()), session));
            });

            context.gameMetrics().stream()
                    .filter(metric -> metric.accuracy() != null)
                    .sorted(Comparator.comparingDouble(GameMetricRecord::accuracy))
                    .limit(3)
                    .forEach(metric -> evidence.add(evidence(
                            label(metric.domainName(), metric.gameName()) + " 정답률",
                            percent(metric.accuracy()),
                            session
                    )));

            evidence.add(evidence(
                    "주의집중 신뢰도",
                    qualityLevelLabel(context.attentionQuality().qualityLevel())
                            + " (" + context.attentionQuality().qualityScore() + ")",
                    session
            ));
        }
        return List.copyOf(evidence);
    }

    private AssistantEvidenceResponse evidence(String label, String value, SessionRecord session) {
        return new AssistantEvidenceResponse(
                label,
                value,
                session.trainingSessionId(),
                session.measuredAt()
        );
    }

    private AssistantQueryResponse noSessionResponse(
            ChildRecord child,
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope
    ) {
        String target = responseTarget(requestedDate, contextType, periodScope);
        String answer = child.name() + "의 " + target
                + " 훈련 회차 데이터가 없습니다. 훈련이 완료되었는지 확인해 주세요.";
        return new AssistantQueryResponse(
                answer,
                List.of(),
                List.of(),
                contextType.name(),
                periodScope == null ? null : periodScope.fromDate(),
                periodScope == null ? null : periodScope.toDate(),
                "fallback"
        );
    }

    public void queryStream(
            AssistantQueryRequest request,
            HttpServletRequest httpServletRequest,
            OutputStream outputStream
    ) throws IOException {
        SseWriter writer = new SseWriter(outputStream);
        validateRequest(request);
        writer.status("accepted");
        Instant dbStartedAt = Instant.now();
        AuthenticatedCounselor counselor = currentCounselorProvider.get(httpServletRequest);
        ChildRecord child = resolveChild(request, counselor.counselorId());
        Optional<String> mismatchedChildName = mismatchedRequestedChildName(
                request,
                child,
                assistantRepository.findChildrenByCounselor(counselor.counselorId())
        );
        if (mismatchedChildName.isPresent()) {
            writer.finalResponse(childScopeMismatchResponse(child, mismatchedChildName.get()));
            writer.done();
            return;
        }
        LocalDate requestedDate = resolveRequestedDate(request);
        AssistantContextType contextType = resolveContextType(request, requestedDate);
        PeriodScope periodScope = contextType == AssistantContextType.PERIOD_TREND
                ? resolvePeriodScope(request)
                : null;
        List<SessionRecord> sessions = resolveSessions(child.childId(), requestedDate, contextType, periodScope);
        if (sessions.isEmpty()) {
            AssistantQueryResponse response = noSessionResponse(child, requestedDate, contextType, periodScope);
            streamFallbackAnswer(response.answer(), writer);
            saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
            writer.finalResponse(response);
            writer.done();
            return;
        }

        List<SessionContext> contexts = contextType == AssistantContextType.PERIOD_TREND
                ? buildSessionContextsBatch(sessions)
                : sessions.stream().map(this::buildSessionContext).toList();
        List<AssistantEvidenceResponse> evidence = buildEvidence(contexts);
        Instant dbEndedAt = Instant.now();
        log.info(
                "AI assistant stream DB context loaded. childId={}, contextType={}, sessionCount={}, evidenceCount={}, startedAt={}, endedAt={}, elapsedMs={}",
                child.childId(),
                contextType.name(),
                sessions.size(),
                evidence.size(),
                dbStartedAt,
                dbEndedAt,
                elapsedMs(dbStartedAt, dbEndedAt)
        );
        writer.status("context_loaded");
        if (contextType == AssistantContextType.LEVEL_RECOMMENDATION) {
            String answer = levelRecommendationAnswer(child, contexts);
            streamFallbackAnswer(answer, writer);
            AssistantQueryResponse response = new AssistantQueryResponse(
                    answer,
                    evidence,
                    contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
                    contextType.name(),
                    periodScope == null ? null : periodScope.fromDate(),
                    periodScope == null ? null : periodScope.toDate(),
                    "rule_based"
            );
            saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
            writer.finalResponse(response);
            writer.done();
            return;
        }

        Map<String, Object> llmContext = buildLlmContext(
                child,
                requestedDate,
                contextType,
                periodScope,
                request.question(),
                contexts,
                evidence
        );
        boolean[] streamedAnyDelta = {false};
        Optional<AssistantLlmAnswer> llmAnswer;
        try {
            writer.status("llm_started");
            llmAnswer = llmClient.answerStream(
                    request.question().trim(),
                    llmContext,
                    delta -> {
                        if (!hasText(delta)) {
                            return;
                        }
                        streamedAnyDelta[0] = true;
                        try {
                            writer.delta(delta);
                        } catch (IOException exception) {
                            throw new UncheckedIOException(exception);
                        }
                    }
            );
        } catch (UncheckedIOException exception) {
            log.warn(
                    "AI assistant stream client connection closed before response completed. childId={}, contextType={}",
                    child.childId(),
                    contextType.name(),
                    exception
            );
            return;
        }

        String answer = llmAnswer
                .map(AssistantLlmAnswer::answer)
                .orElseGet(() -> fallbackAnswerForContext(child, requestedDate, contextType, periodScope, contexts));
        String source = llmAnswer.isPresent() ? "llm" : "fallback";
        if (!streamedAnyDelta[0]) {
            streamFallbackAnswer(answer, writer);
        }

        AssistantQueryResponse response = new AssistantQueryResponse(
                answer,
                evidence,
                contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
                contextType.name(),
                periodScope == null ? null : periodScope.fromDate(),
                periodScope == null ? null : periodScope.toDate(),
                source
        );
        saveChatExchange(counselor.counselorId(), child.childId(), request.question(), response);
        writer.finalResponse(response);
        writer.done();
    }

    public void queryStream(
            long childId,
            AssistantQueryRequest request,
            HttpServletRequest httpServletRequest,
            OutputStream outputStream
    ) throws IOException {
        queryStream(scopedRequest(childId, request), httpServletRequest, outputStream);
    }

    private void streamFallbackAnswer(String answer, SseWriter writer) throws IOException {
        if (!hasText(answer)) {
            return;
        }
        for (int index = 0; index < answer.length(); index += 6) {
            writer.delta(answer.substring(index, Math.min(index + 6, answer.length())));
        }
    }

    private String fallbackAnswerForContext(
            ChildRecord child,
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope,
            List<SessionContext> contexts
    ) {
        if (contexts == null || contexts.isEmpty()) {
            return noSessionResponse(child, requestedDate, contextType, periodScope).answer();
        }
        return switch (contextType) {
            case WRONG_PROBLEMS -> wrongProblemsFallbackAnswer(child, requestedDate, periodScope, contexts);
            case PERIOD_TREND -> periodTrendFallbackAnswer(child, periodScope, contexts);
            case GROWTH_COMPARISON -> growthComparisonFallbackAnswer(child, contexts);
            case LEVEL_RECOMMENDATION -> levelRecommendationAnswer(child, contexts);
            case DATE_SUMMARY, RECENT_SUMMARY -> fallbackAnswer(child, requestedDate, contextType, periodScope, contexts);
        };
    }

    private String wrongProblemsFallbackAnswer(
            ChildRecord child,
            LocalDate requestedDate,
            PeriodScope periodScope,
            List<SessionContext> contexts
    ) {
        SessionContext primary = contexts.get(0);
        Optional<GameMetricRecord> weakest = primary.gameMetrics().stream()
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy));
        String target = responseTarget(requestedDate, AssistantContextType.WRONG_PROBLEMS, periodScope) + " 기준";
        String weakText = weakest
                .map(metric -> label(metric.domainName(), metric.gameName())
                        + "에서 정답률 " + percent(metric.accuracy())
                        + ", 평균 반응시간 " + rounded(metric.avgDurationMs()) + "ms가 확인됩니다")
                .orElse("게임별 오답 지표가 충분하지 않습니다");
        return child.name() + "의 오답 관련 질문은 " + target + "으로 확인했습니다. "
                + weakText + ". 현재는 저장된 지표 중심으로만 답변합니다. "
                + "상세 오답 문항이 필요하면 해당 회차의 오답 목록, 빠른 오답, 답변 변경 횟수를 함께 확인하는 것이 좋습니다.";
    }

    private String periodTrendFallbackAnswer(ChildRecord child, PeriodScope periodScope, List<SessionContext> contexts) {
        Map<String, Object> trend = firstVsSecondHalf(contexts);
        String target = periodScope == null
                ? "선택한 기간"
                : periodScope.fromDate() + "부터 " + periodScope.toDate() + "까지";
        Double accuracyDelta = (Double) trend.get("deltaAccuracy");
        Double focusedDelta = (Double) trend.get("deltaFocusedRatio");
        String accuracyText = accuracyDelta == null
                ? "정답률 변화는 계산하기 어렵습니다"
                : "정답률은 전반 대비 " + signedPercent(accuracyDelta) + " 변화했습니다";
        String focusText = focusedDelta == null
                ? "집중 유지 비율 변화는 계산하기 어렵습니다"
                : "집중 유지 비율은 " + signedPercent(focusedDelta * 100.0) + " 변화했습니다";
        return child.name() + "의 기간 추세는 " + target + "의 완료 회차 " + contexts.size() + "개를 기준으로 요약했습니다. "
                + accuracyText + ", " + focusText + ". "
                + "대표 지표로 계산한 결과라 회차별 게임 구성이 다르면 참고용으로 해석해야 합니다.";
    }

    private String growthComparisonFallbackAnswer(ChildRecord child, List<SessionContext> contexts) {
        SessionContext first = contexts.get(0);
        SessionContext recent = contexts.get(contexts.size() - 1);
        Double accuracyDelta = delta(overallAccuracy(first), overallAccuracy(recent));
        Double durationDelta = delta(overallAvgDuration(first), overallAvgDuration(recent));
        String accuracyText = accuracyDelta == null
                ? "정답률 변화는 계산하기 어렵습니다"
                : "정답률은 첫 회차 대비 " + signedPercent(accuracyDelta) + " 변화했습니다";
        String durationText = durationDelta == null
                ? "반응시간 변화는 계산하기 어렵습니다"
                : "평균 반응시간은 " + signedNumber(durationDelta) + "ms 변화했습니다";
        return child.name() + "의 성장 비교는 첫 완료 회차와 최근 완료 회차를 기준으로 확인했습니다. "
                + accuracyText + ", " + durationText + ". "
                + "두 회차의 게임 구성이 다를 수 있으므로 단정적인 성장 판단보다는 변화 방향을 보는 참고 지표로 사용하는 것이 좋습니다.";
    }

    private class SseWriter {
        private final OutputStream outputStream;

        SseWriter(OutputStream outputStream) {
            this.outputStream = outputStream;
        }

        void delta(String delta) throws IOException {
            write(Map.of("type", "delta", "delta", delta));
        }

        void status(String status) throws IOException {
            write(Map.of("type", "status", "status", status));
        }

        void finalResponse(AssistantQueryResponse response) throws IOException {
            write(Map.of("type", "final", "response", response));
        }

        void done() throws IOException {
            outputStream.write("data: [DONE]\n\n".getBytes(StandardCharsets.UTF_8));
            outputStream.flush();
        }

        private void write(Map<String, Object> payload) throws IOException {
            String body = "data: " + objectMapper.writeValueAsString(payload) + "\n\n";
            outputStream.write(body.getBytes(StandardCharsets.UTF_8));
            outputStream.flush();
        }
    }

    private AssistantQueryResponse childScopeMismatchResponse(ChildRecord child, String requestedChildName) {
        String answer = "현재 대시보드는 " + child.name()
                + " 아동에게 연결되어 있어 " + child.name()
                + "의 정보와 훈련 데이터로만 답변할 수 있습니다. "
                + requestedChildName + "에 대한 질문은 해당 아동의 대시보드에서 다시 질문해 주세요.";
        return new AssistantQueryResponse(
                answer,
                List.of(),
                List.of(),
                "CHILD_SCOPE_MISMATCH",
                null,
                null,
                "refusal"
        );
    }

    private String fallbackAnswer(
            ChildRecord child,
            LocalDate requestedDate,
            AssistantContextType contextType,
            PeriodScope periodScope,
            List<SessionContext> contexts
    ) {
        SessionContext primary = contexts.get(0);
        Optional<GameMetricRecord> weakest = primary.gameMetrics().stream()
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy));
        String target = responseTarget(requestedDate, contextType, periodScope) + " 회차";
        String attentionText = primary.attentionSummary()
                .map(summary -> "평균 참여도 " + rounded(summary.avgEngagementScore())
                        + ", 화면 이탈 비율 " + percentRatio(summary.awayRatio()))
                .orElse("주의집중 요약 데이터가 없습니다");
        String weakText = weakest
                .map(metric -> "가장 낮게 관찰된 영역은 " + label(metric.domainName(), metric.gameName())
                        + "이며 정답률은 " + percent(metric.accuracy()) + "입니다")
                .orElse("영역별 정답률 데이터가 없습니다");

        return child.name() + "의 " + target + " 요약입니다. " + attentionText + ". "
                + weakText + ". 저장된 지표를 기준으로 답변했습니다.";
    }

    private String levelRecommendationAnswer(ChildRecord child, List<SessionContext> contexts) {
        AttentionQualityResponse attentionQuality = contexts.isEmpty()
                ? attentionQualityService.evaluate(null, Optional.empty(), Optional.empty())
                : contexts.get(0).attentionQuality();
        TrainingRecommendationResponse recommendation = recommendationService.recommend(
                child.childId(),
                aiAnalysisRepository.findRecentGameMetrics(child.childId(), RECOMMENDATION_RECENT_SESSION_LIMIT),
                aiAnalysisRepository.findActiveGames(),
                attentionQuality
        );

        List<TrainingRecommendationItemResponse> items = recommendation.recommendations();
        if (items == null || items.isEmpty()) {
            return child.name() + "의 다음 훈련 추천을 만들 활성 게임 정보가 부족합니다. "
                    + "먼저 사용 가능한 게임 설정과 최근 완료 회차가 있는지 확인해 주세요.";
        }

        String domains = String.join(", ", items.stream()
                .map(TrainingRecommendationItemResponse::domainName)
                .filter(this::hasText)
                .distinct()
                .toList());
        StringBuilder answer = new StringBuilder();
        answer.append(child.name()).append("의 다음 훈련은 ");
        if (hasText(domains)) {
            answer.append(domains).append(" 영역을 고르게 배치하는 방향이 좋습니다.");
        } else {
            answer.append("최근 추천 게임을 중심으로 안정적으로 구성하는 것이 좋습니다.");
        }
        answer.append(" 최근 수행 지표와 주의집중 신뢰도를 함께 보아 급격한 상향보다는 한 번 더 안정성을 확인하는 구성이 적절합니다.");

        for (TrainingRecommendationItemResponse item : items) {
            answer.append("\n- ")
                    .append(recommendationTitle(item))
                    .append(": 난이도 ")
                    .append(safeInt(item.recommendedDifficulty()))
                    .append(", ")
                    .append(safeInt(item.problemCount()))
                    .append("문항을 추천합니다. 신뢰도는 ")
                    .append(confidenceLabel(item.confidence()))
                    .append("입니다");

            String evidence = conciseEvidence(item.evidence());
            if (hasText(evidence)) {
                answer.append("; 근거는 ").append(evidence).append("입니다");
            }
            if (hasText(item.reason())) {
                answer.append(". ").append(item.reason());
            } else {
                answer.append(".");
            }
        }

        answer.append("\n다음 회차 후에는 영역별 정답률, 평균 반응시간, 빠른 오답 수가 유지되는지 확인하고, 두 회차 연속 안정적이면 난이도나 문항 수 상향을 다시 검토하세요.");
        return answer.toString();
    }

    private String recommendationTitle(TrainingRecommendationItemResponse item) {
        String domain = item.domainName();
        String game = item.gameName();
        if (hasText(domain) && hasText(game)) {
            return domain + " " + game;
        }
        if (hasText(game)) {
            return game;
        }
        return hasText(domain) ? domain : "추천 게임";
    }

    private String conciseEvidence(List<String> evidence) {
        if (evidence == null || evidence.isEmpty()) {
            return "";
        }
        return String.join(", ", evidence.stream()
                .filter(this::hasText)
                .limit(3)
                .toList());
    }

    private String confidenceLabel(String confidence) {
        if ("high".equals(confidence)) {
            return "높음";
        }
        if ("medium".equals(confidence)) {
            return "중간";
        }
        if ("low".equals(confidence) || "low_confidence".equals(confidence)) {
            return "낮음";
        }
        return "확인 필요";
    }

    private String responseTarget(LocalDate requestedDate, AssistantContextType contextType, PeriodScope periodScope) {
        if (contextType == AssistantContextType.PERIOD_TREND && periodScope != null) {
            return periodScope.fromDate() + "부터 " + periodScope.toDate() + "까지";
        }
        if (requestedDate != null) {
            return requestedDate.toString();
        }
        return "최근 완료";
    }

    private AssistantSessionResponse toSessionResponse(SessionRecord session) {
        return new AssistantSessionResponse(
                session.trainingSessionId(),
                session.childId(),
                session.childName(),
                session.measuredAt(),
                session.status()
        );
    }

    private BusinessException validationError(String field, String reason) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Invalid request value.",
                List.of(Map.of("field", field, "reason", reason))
        );
    }

    private BusinessException notFound(String code, String field, Object value) {
        return new BusinessException(
                HttpStatus.NOT_FOUND,
                code,
                "Requested resource was not found.",
                List.of(Map.of("field", field, "reason", "not_found", "value", value))
        );
    }

    private String label(String domainName, String gameName) {
        if (hasText(domainName) && hasText(gameName)) {
            return domainName + " / " + gameName;
        }
        if (hasText(gameName)) {
            return gameName;
        }
        return hasText(domainName) ? domainName : "미분류 영역";
    }

    private String percent(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : rounded(value) + "%";
    }

    private String percentRatio(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : rounded(value * 100.0) + "%";
    }

    private String signedPercent(Double value) {
        return signedNumber(value) + "%p";
    }

    private String signedNumber(Double value) {
        if (value == null || !Double.isFinite(value)) {
            return "N/A";
        }
        return (value > 0 ? "+" : "") + rounded(value);
    }

    private String rounded(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : String.format("%.1f", value);
    }

    private String qualityLevelLabel(String qualityLevel) {
        return switch (qualityLevel) {
            case "reliable" -> "신뢰 가능";
            case "caution" -> "해석 주의";
            case "low_confidence" -> "신뢰 낮음";
            default -> "분석 대기";
        };
    }

    private Double overallAccuracy(SessionContext context) {
        int problemCount = 0;
        double weightedSum = 0.0;
        for (GameMetricRecord metric : context.gameMetrics()) {
            if (metric.accuracy() == null || metric.problemCount() == null) {
                continue;
            }
            problemCount += metric.problemCount();
            weightedSum += metric.accuracy() * metric.problemCount();
        }
        return problemCount == 0 ? null : weightedSum / problemCount;
    }

    private Double overallAvgDuration(SessionContext context) {
        int problemCount = 0;
        double weightedSum = 0.0;
        for (GameMetricRecord metric : context.gameMetrics()) {
            if (metric.avgDurationMs() == null || metric.problemCount() == null) {
                continue;
            }
            problemCount += metric.problemCount();
            weightedSum += metric.avgDurationMs() * metric.problemCount();
        }
        return problemCount == 0 ? null : weightedSum / problemCount;
    }

    private Double average(List<Double> values) {
        List<Double> validValues = values.stream()
                .filter(value -> value != null && Double.isFinite(value))
                .toList();
        if (validValues.isEmpty()) {
            return null;
        }
        return validValues.stream().mapToDouble(Double::doubleValue).average().orElse(Double.NaN);
    }

    private Double delta(Double before, Double after) {
        if (before == null || after == null || !Double.isFinite(before) || !Double.isFinite(after)) {
            return null;
        }
        return after - before;
    }

    private int safeInt(Integer value) {
        return value == null ? 0 : value;
    }

    private Object jsonValue(String rawJson) {
        if (rawJson == null || rawJson.isBlank()) {
            return null;
        }
        try {
            JsonNode node = objectMapper.readTree(rawJson);
            return node.isMissingNode() || node.isNull() ? null : node;
        } catch (IOException exception) {
            return rawJson;
        }
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }

    private long elapsedMs(Instant startedAt, Instant endedAt) {
        return Duration.between(startedAt, endedAt).toMillis();
    }

    private record SessionContext(
            SessionRecord session,
            List<GameMetricRecord> gameMetrics,
            Optional<AttentionSummaryRecord> attentionSummary,
            AttentionQualityResponse attentionQuality
    ) {
    }

    private record PeriodScope(
            LocalDate fromDate,
            LocalDate toDate,
            String bucket
    ) {
    }
}
