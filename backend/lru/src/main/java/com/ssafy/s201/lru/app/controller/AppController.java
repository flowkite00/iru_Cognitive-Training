package com.ssafy.s201.lru.app.controller;

import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.NBackGameConfig;
import com.ssafy.s201.lru.app.dto.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.dto.ShadowGameConfig;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameConfig;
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
        // TODO: Replace this temporary hardcoded selection with the actual games
        // loaded from DB for the child identified by the incoming serial code.
        List<TrainingGameAssembler.GameConfigSpec<?>> selectedGames = List.of(
                new TrainingGameAssembler.GameConfigSpec<>(
                        1L,
                        GameType.N_BACK,
                        new NBackGameConfig(List.of(1, 2, 3, 4), 3, 20)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        2L,
                        GameType.SHADOW,
                        new ShadowGameConfig(List.of(11, 12, 13, 14, 15, 16), 3, 30)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        3L,
                        GameType.RAVEN_MATRIX,
                        new RavenMatrixGameConfig(List.of(21, 22, 23, 24, 25, 26), 1, 10)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        4L,
                        GameType.RAVEN_PUZZLE,
                        new RavenPuzzleGameConfig(List.of(31, 32, 33, 34, 35, 36), 2, 10)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        5L,
                        GameType.TAP_ON_SOUND,
                        new TapOnSoundGameConfig(4)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        6L,
                        GameType.REASONING_SPEECH,
                        new ReasoningSpeechGameConfig(
                                2,
                                List.of(
                                        new ReasoningSpeechSource("컵이 엎어져 있어서 물이 샜어요. 왜 그랬을까요?", "컵을 건드렸기 때문이에요."),
                                        new ReasoningSpeechSource("비가 와서 길바닥이 젖었어요. 왜 그럴까요?", "빗물이 내렸기 때문이에요."),
                                        new ReasoningSpeechSource("전등을 켰더니 방이 밝아졌어요. 왜일까요?", "불이 켜졌기 때문이에요."),
                                        new ReasoningSpeechSource("얼음을 밖에 두었더니 작아졌어요. 왜 그럴까요?", "녹았기 때문이에요."),
                                        new ReasoningSpeechSource("바람이 불어서 나뭇잎이 흔들렸어요. 왜일까요?", "바람이 닿았기 때문이에요."),
                                        new ReasoningSpeechSource("문을 열었더니 소리가 들렸어요. 왜 그럴까요?", "밖의 소리가 들어왔기 때문이에요."),
                                        new ReasoningSpeechSource("풍선을 놓쳤더니 위로 올라갔어요. 왜일까요?", "가벼워서 떠올랐기 때문이에요.")
                                )
                        )
                )
        );

        return new StartTrainingSessionResponse(
                "started",
                trainingGameAssembler.assemble(selectedGames)
        );
    }
}
