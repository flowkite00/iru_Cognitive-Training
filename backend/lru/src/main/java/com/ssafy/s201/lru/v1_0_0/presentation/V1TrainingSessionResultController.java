package com.ssafy.s201.lru.v1_0_0.presentation;

import com.ssafy.s201.lru.v1_0_0.application.V1TrainingSessionResultService;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1SaveGameResultsResponse;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1.0.0/training-sessions")
public class V1TrainingSessionResultController {

    private final V1TrainingSessionResultService resultService;

    public V1TrainingSessionResultController(V1TrainingSessionResultService resultService) {
        this.resultService = resultService;
    }

    @PostMapping("/{trainingSessionId}/games/{sessionGameId}/results")
    public V1SaveGameResultsResponse saveGameResults(
            @PathVariable Long trainingSessionId,
            @PathVariable Long sessionGameId,
            @RequestBody V1SaveGameResultsRequest request
    ) {
        return resultService.saveGameResults(trainingSessionId, sessionGameId, request);
    }
}
