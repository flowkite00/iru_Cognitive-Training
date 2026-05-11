package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAssistantLlmClient;
import com.ssafy.s201.lru.counselor.infrastructure.AiAssistantLlmClient.AssistantLlmAnswer;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAssistantRepository;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAssistantRepository.ChildRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantEvidenceResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantSessionResponse;
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.time.DateTimeException;
import java.time.LocalDate;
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
    private static final int MAX_QUESTION_LENGTH = 500;
    private static final Pattern FULL_DATE_PATTERN = Pattern.compile("(20\\d{2})[-./](\\d{1,2})[-./](\\d{1,2})");
    private static final Pattern MONTH_DAY_PATTERN = Pattern.compile("(\\d{1,2})\\s*(?:월|[-./])\\s*(\\d{1,2})\\s*(?:일)?");

    private final CounselorAssistantRepository assistantRepository;
    private final AiAnalysisRepository aiAnalysisRepository;
    private final AttentionQualityService attentionQualityService;
    private final AiAssistantLlmClient llmClient;

    public CounselorAssistantService(
            CounselorAssistantRepository assistantRepository,
            AiAnalysisRepository aiAnalysisRepository,
            AttentionQualityService attentionQualityService,
            AiAssistantLlmClient llmClient
    ) {
        this.assistantRepository = assistantRepository;
        this.aiAnalysisRepository = aiAnalysisRepository;
        this.attentionQualityService = attentionQualityService;
        this.llmClient = llmClient;
    }

    @Transactional(readOnly = true)
    public AssistantQueryResponse query(AssistantQueryRequest request, HttpServletRequest httpServletRequest) {
        validateRequest(request);
        AuthenticatedCounselor counselor = currentCounselor(httpServletRequest);
        ChildRecord child = resolveChild(request, counselor.counselorId());
        LocalDate requestedDate = resolveRequestedDate(request);
        List<SessionRecord> sessions = resolveSessions(child.childId(), requestedDate);
        if (sessions.isEmpty()) {
            return noSessionResponse(child, requestedDate);
        }

        List<SessionContext> contexts = sessions.stream()
                .map(this::buildSessionContext)
                .toList();
        List<AssistantEvidenceResponse> evidence = buildEvidence(contexts);
        Map<String, Object> llmContext = buildLlmContext(child, requestedDate, contexts, evidence);
        Optional<AssistantLlmAnswer> llmAnswer = llmClient.answer(request.question().trim(), llmContext);

        String answer = llmAnswer
                .map(AssistantLlmAnswer::answer)
                .orElseGet(() -> fallbackAnswer(child, requestedDate, contexts));
        String source = llmAnswer.isPresent() ? "llm" : "fallback";

        return new AssistantQueryResponse(
                answer,
                evidence,
                contexts.stream().map(context -> toSessionResponse(context.session())).toList(),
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
        if (request.question().trim().length() > MAX_QUESTION_LENGTH) {
            throw validationError("question", "too_long");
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

    private List<SessionRecord> resolveSessions(long childId, LocalDate date) {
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

    private Map<String, Object> buildLlmContext(
            ChildRecord child,
            LocalDate requestedDate,
            List<SessionContext> contexts,
            List<AssistantEvidenceResponse> evidence
    ) {
        Map<String, Object> context = new LinkedHashMap<>();
        Map<String, Object> childPayload = new LinkedHashMap<>();
        childPayload.put("childId", child.childId());
        childPayload.put("name", child.name());
        childPayload.put("age", child.age());
        context.put("child", childPayload);
        context.put("requestedDate", requestedDate);
        context.put("dateMode", requestedDate == null ? "recent_sessions" : "specific_date");
        context.put("evidence", evidence);
        context.put("sessions", contexts.stream().map(this::sessionPayload).toList());
        return context;
    }

    private Map<String, Object> sessionPayload(SessionContext context) {
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("session", context.session());
        payload.put("gameMetrics", context.gameMetrics());
        payload.put("attentionSummary", context.attentionSummary().orElse(null));
        payload.put("attentionQuality", context.attentionQuality());
        return payload;
    }

    private List<AssistantEvidenceResponse> buildEvidence(List<SessionContext> contexts) {
        List<AssistantEvidenceResponse> evidence = new ArrayList<>();
        for (SessionContext context : contexts) {
            SessionRecord session = context.session();
            context.attentionSummary().ifPresent(summary -> {
                evidence.add(evidence("average engagement", rounded(summary.avgEngagementScore()), session));
                evidence.add(evidence("focused ratio", percentRatio(summary.focusedRatio()), session));
                evidence.add(evidence("away ratio", percentRatio(summary.awayRatio()), session));
            });

            context.gameMetrics().stream()
                    .filter(metric -> metric.accuracy() != null)
                    .sorted(Comparator.comparingDouble(GameMetricRecord::accuracy))
                    .limit(3)
                    .forEach(metric -> evidence.add(evidence(
                            label(metric.domainName(), metric.gameName()) + " accuracy",
                            percent(metric.accuracy()),
                            session
                    )));

            evidence.add(evidence(
                    "attention quality",
                    context.attentionQuality().qualityLevel() + " (" + context.attentionQuality().qualityScore() + ")",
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

    private AssistantQueryResponse noSessionResponse(ChildRecord child, LocalDate requestedDate) {
        String target = requestedDate == null ? "recent completed" : requestedDate.toString();
        String answer = child.name() + " has no " + target
                + " training session data available. Please check whether training was completed.";
        return new AssistantQueryResponse(answer, List.of(), List.of(), "fallback");
    }

    private String fallbackAnswer(
            ChildRecord child,
            LocalDate requestedDate,
            List<SessionContext> contexts
    ) {
        SessionContext primary = contexts.get(0);
        Optional<GameMetricRecord> weakest = primary.gameMetrics().stream()
                .filter(metric -> metric.accuracy() != null)
                .min(Comparator.comparingDouble(GameMetricRecord::accuracy));
        String target = requestedDate == null ? "recent completed sessions" : requestedDate.toString();
        String attentionText = primary.attentionSummary()
                .map(summary -> "average engagement " + rounded(summary.avgEngagementScore())
                        + ", away ratio " + percentRatio(summary.awayRatio()))
                .orElse("attention summary is not available");
        String weakText = weakest
                .map(metric -> "lowest observed area is " + label(metric.domainName(), metric.gameName())
                        + " with accuracy " + percent(metric.accuracy()))
                .orElse("area-level accuracy is not available");

        return child.name() + "'s " + target + " summary: " + attentionText + ". "
                + weakText + ". LLM is unavailable, so this answer is based on stored metrics.";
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

    private AuthenticatedCounselor currentCounselor(HttpServletRequest request) {
        Object authenticatedCounselor = request.getAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE);
        if (authenticatedCounselor instanceof AuthenticatedCounselor value) {
            return value;
        }
        throw new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "AUTH_UNAUTHORIZED",
                "Authentication is required.",
                List.of()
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
}
