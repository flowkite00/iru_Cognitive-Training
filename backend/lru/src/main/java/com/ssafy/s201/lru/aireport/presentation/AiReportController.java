package com.ssafy.s201.lru.aireport.presentation;

import com.ssafy.s201.lru.aireport.application.AiReportService;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportResponse;
import com.ssafy.s201.lru.aireport.presentation.dto.AiReportDtos.AiReportStatusResponse;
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
    public AiReportResponse getAiReport(@PathVariable Long trainingSessionId) {
        return service.getOrCreateReport(trainingSessionId);
    }

    @GetMapping("/status")
    public AiReportStatusResponse getAiReportStatus(@PathVariable Long trainingSessionId) {
        return service.getReportStatus(trainingSessionId);
    }

    @PostMapping("/retry")
    public AiReportResponse retryAiReport(@PathVariable Long trainingSessionId) {
        return service.retryReport(trainingSessionId);
    }
}
