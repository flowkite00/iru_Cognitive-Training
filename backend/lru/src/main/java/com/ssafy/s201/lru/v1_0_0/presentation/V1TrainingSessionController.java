package com.ssafy.s201.lru.v1_0_0.presentation;

import com.ssafy.s201.lru.v1_0_0.application.V1TrainingSessionService;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartTrainingSessionRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1TrainingSessionResponse;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1.0.0/training-sessions")
public class V1TrainingSessionController {

    private final V1TrainingSessionService v1TrainingSessionService;

    public V1TrainingSessionController(V1TrainingSessionService v1TrainingSessionService) {
        this.v1TrainingSessionService = v1TrainingSessionService;
    }

    @PostMapping("/{sessionNo}")
    public V1TrainingSessionResponse startTrainingSession(
            @PathVariable Integer sessionNo,
            @RequestBody V1StartTrainingSessionRequest request
    ) {
        return v1TrainingSessionService.startSession(sessionNo, request);
    }
}
