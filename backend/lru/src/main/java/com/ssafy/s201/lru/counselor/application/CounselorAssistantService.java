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
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantEvidenceResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantSessionResponse;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.auth.CurrentCounselorProvider;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.io.IOException;
import java.time.DateTimeException;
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
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CounselorAssistantService {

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

    public CounselorAssistantService(
            CounselorAssistantRepository assistantRepository,
            AiAnalysisRepository aiAnalysisRepository,
            AttentionQualityService attentionQualityService,
            TrainingRecommendationService recommendationService,
            AiAssistantLlmClient llmClient,
            AiAssistantContextProperties llmContextProperties,
            AssistantIntentClassifier intentClassifier,
            ObjectMapper objectMapper,
            CurrentCounselorProvider currentCounselorProvider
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
    }

    @Transactional(readOnly = true)
    public AssistantQueryResponse query(AssistantQueryRequest request, HttpServletRequest httpServletRequest) {
        validateRequest(request);
        AuthenticatedCounselor counselor = currentCounselorProvider.get(httpServletRequest);
        ChildRecord child = resolveChild(request, counselor.counselorId());
        LocalDate requestedDate = resolveRequestedDate(request);
        AssistantContextType contextType = resolveContextType(request, requestedDate);
        PeriodScope periodScope = contextType == AssistantContextType.PERIOD_TREND
                ? resolvePeriodScope(request)
                : null;
        List<SessionRecord> sessions = resolveSessions(child.childId(), requestedDate, contextType, periodScope);
        if (sessions.isEmpty()) {
            return noSessionResponse(child, requestedDate, contextType, periodScope);
        }

        List<SessionContext> contexts = contextType == AssistantContextType.PERIOD_TREND
                ? buildSessionContextsBatch(sessions)
                : sessions.stream().map(this::buildSessionContext).toList();
        List<AssistantEvidenceResponse> evidence = buildEvidence(contexts);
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
                .orElseGet(() -> fallbackAnswer(child, requestedDate, contextType, periodScope, contexts));
        String source = llmAnswer.isPresent() ? "llm" : "fallback";

        return new AssistantQueryResponse(
                answer,
                evidence,
                contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
                contextType.name(),
                periodScope == null ? null : periodScope.fromDate(),
                periodScope == null ? null : periodScope.toDate(),
                source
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
        return assistantRepository.findChildByName(childName, counselorId)
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "childName", childName));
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
        data.put("instruction", "Use ruleBasedRecommendation as the source of truth. Explain every recommendation item by domain. Do not invent a level outside max difficulty and do not focus on only one low-scoring game when multiple domains are available.");
        return data;
    }

    private List<String> answerRules(AssistantContextType contextType) {
        List<String> rules = new ArrayList<>(List.of(
                "Use only the provided context data.",
                "Do not make diagnoses or medical labels.",
                "If data is insufficient, clearly say what is not confirmed.",
                "Include concrete evidence values when possible.",
                "Recommendations are counselor decision support, not automatic decisions.",
                "Answer the counselor's question first before giving background explanation.",
                "Include a concrete next counseling or training action whenever the provided data supports one.",
                "Every suggested action must be linked to at least one provided evidence value or observation.",
                "If the answer says to monitor, specify what to monitor in the next session.",
                "If the answer cannot recommend an action, explain what data is missing and what should be collected next.",
                "When the context supports a decision, include one decision label: maintain, raise, lower, observe, or insufficient data."
        ));
        if (contextType == AssistantContextType.RECENT_SUMMARY || contextType == AssistantContextType.DATE_SUMMARY) {
            rules.add("Summarize the strongest and weakest observable areas only when evidence exists.");
            rules.add("End with what to reinforce, what to watch next, and whether current difficulty should be maintained or reviewed.");
            rules.add("Use concrete values such as accuracy, duration, attention ratio, problem count, or wrong answer pattern when available.");
        }
        if (contextType == AssistantContextType.WRONG_PROBLEMS) {
            rules.add("Group wrong answers by observable pattern such as domain, game, difficulty, response time, or repeated item type.");
            rules.add("Do not infer the child's cause or ability from wrong answers alone.");
            rules.add("End with how the counselor should review the wrong problems: retry same type, lower difficulty, add explanation, or observe response time.");
        }
        if (contextType == AssistantContextType.PERIOD_TREND) {
            rules.add("For long-period questions, summarize by bucketTrend and firstVsSecondHalf. Do not claim that every session was individually reviewed.");
            rules.add("If detailed per-session explanation is requested, state that the answer is based on summarized trend data and representative sample sessions.");
            rules.add("After summarizing the trend, state whether the counselor should maintain, adjust, or keep observing the current training direction.");
            rules.add("Mention which metric should be checked in the next period to confirm the trend.");
            rules.add("Do not only describe bucketTrend; translate the trend into a next training decision.");
        }
        if (contextType == AssistantContextType.GROWTH_COMPARISON) {
            rules.add("Compare first and latest sessions using concrete deltas when available.");
            rules.add("Separate confirmed improvement from uncertain comparison caused by different game mix.");
            rules.add("End with one next action to confirm whether the observed change is stable.");
        }
        if (contextType == AssistantContextType.LEVEL_RECOMMENDATION) {
            rules.add("This is a training direction and game difficulty recommendation task.");
            rules.add("Use data.ruleBasedRecommendation as the source of truth. Do not create recommendations that conflict with it.");
            rules.add("Mention every item in data.ruleBasedRecommendation.recommendations. Do not answer with only the weakest game or one domain.");
            rules.add("Before finalizing, check that the number of recommendation items mentioned in the answer equals data.ruleBasedRecommendation.recommendations.length.");
            rules.add("Compare attention, memory, language, and problem-solving domains when those domains appear in recentPerformance, evidence, or ruleBasedRecommendation.");
            rules.add("For each recommended domain, include gameName, recommendedDifficulty, problemCount, confidence, reason, and at least one evidence value when available.");
            rules.add("Separate weak-domain observation from final recommendation. A low score in one game is not enough to conclude the entire next training plan.");
            rules.add("If any of the four domains has no recent data, say that the domain has insufficient data instead of guessing a level.");
            rules.add("Explain whether the recommendation is maintain, raise, lower, or observe-at-same-level when the context supports that wording.");
            rules.add("End with concrete counselor action: what to assign next, what to watch in the next session, and when to reconsider difficulty.");
            rules.add("For each recommendation, explicitly say why this is maintain, raise, lower, or observe-at-same-level.");
            rules.add("For the next session, specify the assignment plan and the condition for reconsidering difficulty.");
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
        String answer = child.name() + " has no " + target
                + " training session data available. Please check whether training was completed.";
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
        String target = responseTarget(requestedDate, contextType, periodScope) + " sessions";
        String attentionText = primary.attentionSummary()
                .map(summary -> "평균 참여도 " + rounded(summary.avgEngagementScore())
                        + ", 화면 이탈 비율 " + percentRatio(summary.awayRatio()))
                .orElse("주의집중 요약 데이터가 없습니다");
        String weakText = weakest
                .map(metric -> "가장 낮게 관찰된 영역은 " + label(metric.domainName(), metric.gameName())
                        + "이며 정답률은 " + percent(metric.accuracy()) + "입니다")
                .orElse("영역별 정답률 데이터가 없습니다");

        return child.name() + "'s " + target + " summary: " + attentionText + ". "
                + weakText + ". LLM is unavailable, so this answer is based on stored metrics.";
    }

    private String responseTarget(LocalDate requestedDate, AssistantContextType contextType, PeriodScope periodScope) {
        if (contextType == AssistantContextType.PERIOD_TREND && periodScope != null) {
            return periodScope.fromDate() + " to " + periodScope.toDate();
        }
        if (requestedDate != null) {
            return requestedDate.toString();
        }
        return "recent completed";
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
        return hasText(domainName) ? domainName : "unknown area";
    }

    private String percent(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : rounded(value) + "%";
    }

    private String percentRatio(Double value) {
        return value == null || !Double.isFinite(value) ? "N/A" : rounded(value * 100.0) + "%";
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
