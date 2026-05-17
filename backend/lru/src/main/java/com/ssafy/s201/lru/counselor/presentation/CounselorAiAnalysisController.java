package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.SessionAnalysisSnapshotService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AiAnalysisDashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAiAnalysisDtos.AttentionQualityResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor")
public class CounselorAiAnalysisController {

    private final SessionAnalysisSnapshotService service;

    public CounselorAiAnalysisController(SessionAnalysisSnapshotService service) {
        this.service = service;
    }

    @GetMapping("/children/{childId}/ai-analysis/latest")
    public AiAnalysisDashboardResponse getLatestAiAnalysis(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getLatestAnalysis(childId, httpServletRequest);
    }

    @GetMapping("/training-sessions/{trainingSessionId}/ai-analysis")
    public AiAnalysisDashboardResponse getTrainingSessionAiAnalysis(
            @PathVariable Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getSessionAnalysis(trainingSessionId, httpServletRequest);
    }

    @GetMapping("/training-sessions/{trainingSessionId}/attention-quality")
    public AttentionQualityResponse getAttentionQuality(
            @PathVariable Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getAttentionQuality(trainingSessionId, httpServletRequest);
    }
}
