package com.ssafy.s201.lru.aireport.presentation;

import com.ssafy.s201.lru.aireport.application.AiReportService;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportStatusResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor/training-sessions/{trainingSessionId}/ai-report")
public class AiReportController {

    private final AiReportService service;

    public AiReportController(AiReportService service) {
        this.service = service;
    }

    @GetMapping
    public AiReportResponse getAiReport(
            @PathVariable Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getOrCreateReport(trainingSessionId, httpServletRequest);
    }

    @GetMapping("/status")
    public AiReportStatusResponse getAiReportStatus(
            @PathVariable Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getReportStatus(trainingSessionId, httpServletRequest);
    }

    @PostMapping("/retry")
    public AiReportResponse retryAiReport(
            @PathVariable Long trainingSessionId,
            HttpServletRequest httpServletRequest
    ) {
        return service.retryReport(trainingSessionId, httpServletRequest);
    }
}
