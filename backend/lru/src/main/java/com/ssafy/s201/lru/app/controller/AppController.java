package com.ssafy.s201.lru.app.controller;

import com.ssafy.s201.lru.app.dto.NBackGameConfig;
import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.service.TrainingGameAssembler;
import java.util.List;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/app")
public class AppController {

    private final TrainingGameAssembler trainingGameAssembler;

    public AppController(TrainingGameAssembler trainingGameAssembler) {
        this.trainingGameAssembler = trainingGameAssembler;
    }

    @PostMapping("/training-sessions/start")
    public StartTrainingSessionResponse startTrainingSession(
            @RequestBody StartTrainingSessionRequest request
    ) {
        // TODO: Replace this temporary hardcoded selection with the 4 games
        // loaded from DB for the child identified by the incoming serial code.
        List<TrainingGameAssembler.GameConfigSpec<?>> selectedGames = List.of(
                new TrainingGameAssembler.GameConfigSpec<>(
                        1L,
                        GameType.N_BACK,
                        new NBackGameConfig(List.of(0, 1, 2), 3, 20)
                )
        );

        return new StartTrainingSessionResponse(
                "started",
                trainingGameAssembler.assemble(selectedGames)
        );
    }
}
