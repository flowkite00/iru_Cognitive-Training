package com.ssafy.s201.lru.aireport.application;

import com.ssafy.s201.lru.aireport.infrastructure.AiReportRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Propagation;
import org.springframework.transaction.annotation.Transactional;

@Service
public class AiReportRunTransactionService {

    private final AiReportRepository repository;

    public AiReportRunTransactionService(AiReportRepository repository) {
        this.repository = repository;
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public long createRunningReport(
            long trainingSessionId,
            String inputJson,
            String inputHash,
            String reportVersion,
            String promptVersion,
            String modelProvider,
            String modelName
    ) {
        long inputSummaryId = repository.insertAiInputSummary(
                trainingSessionId,
                inputJson,
                inputHash,
                reportVersion,
                promptVersion
        );
        return repository.insertAiReportRunning(
                trainingSessionId,
                inputSummaryId,
                reportVersion,
                promptVersion,
                modelProvider,
                modelName
        );
    }

    @Transactional(propagation = Propagation.REQUIRES_NEW)
    public void markFailed(long aiReportId, String errorMessage) {
        repository.updateAiReportFailed(aiReportId, errorMessage);
    }
}
