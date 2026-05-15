package com.ssafy.s201.lru.counselor.application;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;

@Service
public class StoredAiSessionReportAsyncService {

    private static final Logger log = LoggerFactory.getLogger(StoredAiSessionReportAsyncService.class);

    private final StoredAiSessionReportService storedAiSessionReportService;

    public StoredAiSessionReportAsyncService(StoredAiSessionReportService storedAiSessionReportService) {
        this.storedAiSessionReportService = storedAiSessionReportService;
    }

    @Async
    public void createReportAsync(long trainingSessionId) {
        try {
            storedAiSessionReportService.getOrCreateReport(trainingSessionId);
        } catch (RuntimeException exception) {
            log.warn(
                    "Failed to create stored v2 AI report asynchronously. trainingSessionId={}",
                    trainingSessionId,
                    exception
            );
        }
    }
}
