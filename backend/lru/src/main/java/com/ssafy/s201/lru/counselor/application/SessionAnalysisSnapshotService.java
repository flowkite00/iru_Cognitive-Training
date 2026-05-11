package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.ActiveGameRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionSummaryRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.AttentionWindowQualityRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.GameMetricRecord;
import com.ssafy.s201.lru.counselor.infrastructure.AiAnalysisRepository.SessionRecord;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiAnalysisDashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiSessionReportResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.SessionSummaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.TrainingRecommendationResponse;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class SessionAnalysisSnapshotService {

    private static final int RECENT_SESSION_LIMIT = 5;

    private final AiAnalysisRepository repository;
    private final AttentionQualityService attentionQualityService;
    private final AiSessionReportService reportService;
    private final TrainingRecommendationService recommendationService;

    public SessionAnalysisSnapshotService(
            AiAnalysisRepository repository,
            AttentionQualityService attentionQualityService,
            AiSessionReportService reportService,
            TrainingRecommendationService recommendationService
    ) {
        this.repository = repository;
        this.attentionQualityService = attentionQualityService;
        this.reportService = reportService;
        this.recommendationService = recommendationService;
    }

    @Transactional(readOnly = true)
    public AiAnalysisDashboardResponse getLatestAnalysis(Long childId) {
        validatePositive(childId, "childId");
        Optional<SessionRecord> latestSession = repository.findLatestCompletedSession(childId);
        if (latestSession.isEmpty()) {
            TrainingRecommendationResponse recommendation = recommendationService.recommend(
                    childId,
                    List.of(),
                    repository.findActiveGames(),
                    attentionQualityService.evaluate(null, Optional.empty(), Optional.empty())
            );
            return new AiAnalysisDashboardResponse(
                    childId,
                    null,
                    "not_enough_data",
                    null,
                    new AiSessionReportResponse(
                            "완료된 훈련 회차가 없어 AI 분석 리포트를 만들 수 없습니다.",
                            List.of(),
                            List.of(),
                            List.of(),
                            List.of(),
                            List.of("completed training session not found")
                    ),
                    attentionQualityService.evaluate(null, Optional.empty(), Optional.empty()),
                    recommendation
            );
        }
        return buildAnalysis(latestSession.get());
    }

    @Transactional(readOnly = true)
    public AiAnalysisDashboardResponse getSessionAnalysis(Long trainingSessionId) {
        validatePositive(trainingSessionId, "trainingSessionId");
        SessionRecord session = repository.findSession(trainingSessionId)
                .orElseThrow(() -> notFound("TRAINING_SESSION_NOT_FOUND", "trainingSessionId", trainingSessionId));
        return buildAnalysis(session);
    }

    @Transactional(readOnly = true)
    public AttentionQualityResponse getAttentionQuality(Long trainingSessionId) {
        validatePositive(trainingSessionId, "trainingSessionId");
        repository.findSession(trainingSessionId)
                .orElseThrow(() -> notFound("TRAINING_SESSION_NOT_FOUND", "trainingSessionId", trainingSessionId));
        return attentionQualityService.evaluate(
                trainingSessionId,
                repository.findAttentionSummary(trainingSessionId),
                repository.findAttentionWindowQuality(trainingSessionId)
        );
    }

    private AiAnalysisDashboardResponse buildAnalysis(SessionRecord session) {
        List<GameMetricRecord> gameMetrics = repository.findGameMetrics(session.trainingSessionId());
        Optional<AttentionSummaryRecord> attentionSummary =
                repository.findAttentionSummary(session.trainingSessionId());
        Optional<AttentionWindowQualityRecord> windowQuality =
                repository.findAttentionWindowQuality(session.trainingSessionId());
        AttentionQualityResponse attentionQuality = attentionQualityService.evaluate(
                session.trainingSessionId(),
                attentionSummary,
                windowQuality
        );
        AiSessionReportResponse report = reportService.createReport(
                session,
                gameMetrics,
                attentionSummary,
                attentionQuality
        );
        TrainingRecommendationResponse recommendation = recommendationService.recommend(
                session.childId(),
                repository.findRecentGameMetrics(session.childId(), RECENT_SESSION_LIMIT),
                repository.findActiveGames(),
                attentionQuality
        );

        return new AiAnalysisDashboardResponse(
                session.childId(),
                session.trainingSessionId(),
                "ready",
                new SessionSummaryResponse(
                        session.trainingSessionId(),
                        session.childId(),
                        session.childName(),
                        session.childAge(),
                        session.measuredAt(),
                        session.status()
                ),
                report,
                attentionQuality,
                recommendation
        );
    }

    private void validatePositive(Long value, String field) {
        if (value == null) {
            throw validationError(field, "required");
        }
        if (value <= 0) {
            throw validationError(field, "must_be_positive");
        }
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
}
