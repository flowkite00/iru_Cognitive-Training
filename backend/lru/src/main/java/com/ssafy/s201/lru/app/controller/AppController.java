package com.ssafy.s201.lru.app.controller;

import com.ssafy.s201.lru.app.dto.GameDefinition;
import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.service.GameDefinitionConfigMapper;
import com.ssafy.s201.lru.app.service.GameDefinitionService;
import com.ssafy.s201.lru.app.service.TrainingGameAssembler;
import java.util.List;
import java.util.Map;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/app")
public class AppController {

    private final TrainingGameAssembler trainingGameAssembler;
    private final GameDefinitionService gameDefinitionService;
    private final GameDefinitionConfigMapper gameDefinitionConfigMapper;

    public AppController(
            TrainingGameAssembler trainingGameAssembler,
            GameDefinitionService gameDefinitionService,
            GameDefinitionConfigMapper gameDefinitionConfigMapper
    ) {
        this.trainingGameAssembler = trainingGameAssembler;
        this.gameDefinitionService = gameDefinitionService;
        this.gameDefinitionConfigMapper = gameDefinitionConfigMapper;
    }

    @GetMapping("/games")
    public List<GameDefinition> getActiveGames() {
        return gameDefinitionService.getActiveSupportedGames();
    }

    @PostMapping("/training-sessions/start")
    public StartTrainingSessionResponse startTrainingSession(
            @RequestBody StartTrainingSessionRequest request
    ) {
        List<GameDefinition> activeGames = gameDefinitionService.getActiveSupportedGames();
        List<TrainingGameAssembler.GameConfigSpec<?>> selectedGames = gameDefinitionConfigMapper.toSpecs(
                activeGames,
                Map.of(
                        GameType.N_BACK, 3,
                        GameType.SHADOW, 3,
                        GameType.RAVEN_MATRIX, 1,
                        GameType.RAVEN_PUZZLE, 2,
                        GameType.TAP_ON_SOUND, 4,
                        GameType.REASONING_SPEECH, 2
                ),
                List.of(
                        new ReasoningSpeechSource("question-1", "answer-1"),
                        new ReasoningSpeechSource("question-2", "answer-2"),
                        new ReasoningSpeechSource("question-3", "answer-3"),
                        new ReasoningSpeechSource("question-4", "answer-4"),
                        new ReasoningSpeechSource("question-5", "answer-5"),
                        new ReasoningSpeechSource("question-6", "answer-6"),
                        new ReasoningSpeechSource("question-7", "answer-7")
                )
        );

        return new StartTrainingSessionResponse(
                "started",
                trainingGameAssembler.assemble(selectedGames)
        );
    }
}
