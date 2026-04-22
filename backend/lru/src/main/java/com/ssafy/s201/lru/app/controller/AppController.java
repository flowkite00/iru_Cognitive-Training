package com.ssafy.s201.lru.app.controller;

import com.ssafy.s201.lru.app.dto.DigitSpanGameConfig;
import com.ssafy.s201.lru.app.dto.GameType;
import com.ssafy.s201.lru.app.dto.GoNoGoGameConfig;
import com.ssafy.s201.lru.app.dto.HanoiGameConfig;
import com.ssafy.s201.lru.app.dto.NBackGameConfig;
import com.ssafy.s201.lru.app.dto.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.dto.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.dto.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.dto.ShadowGameConfig;
import com.ssafy.s201.lru.app.dto.SocialChoice;
import com.ssafy.s201.lru.app.dto.SocialChoiceType;
import com.ssafy.s201.lru.app.dto.SocialSkillGameConfig;
import com.ssafy.s201.lru.app.dto.SocialSkillSource;
import com.ssafy.s201.lru.app.dto.StarPositionMemoryGameConfig;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.dto.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.dto.VocabularyGameConfig;
import com.ssafy.s201.lru.app.dto.VocabularySource;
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
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        7L,
                        GameType.VOCABULARY_COMPREHENSION,
                        new VocabularyGameConfig(
                                2,
                                6,
                                List.of(
                                        new VocabularySource(1L, "민준이는 배가 고파서 주방으로 갔어요.", "주방", "음식을 준비하는 곳",
                                                List.of("잠을 자는 곳", "공부하는 곳", "운동하는 곳")),
                                        new VocabularySource(2L, "하늘에 구름이 많이 떠 있었어요.", "구름", "하늘에 떠 있는 물방울 덩어리",
                                                List.of("땅속에 있는 돌", "바다에 사는 물고기", "밤에 켜는 등")),
                                        new VocabularySource(3L, "아이가 우산을 쓰고 걸었어요.", "우산", "비를 막을 때 쓰는 물건",
                                                List.of("소리를 듣는 물건", "글씨를 쓰는 물건", "문을 여는 물건")),
                                        new VocabularySource(4L, "할머니는 시장에서 사과를 샀어요.", "시장", "물건을 사고파는 곳",
                                                List.of("책을 읽는 곳", "기차를 타는 곳", "잠을 자는 곳")),
                                        new VocabularySource(5L, "지우는 연필로 그림을 그렸어요.", "연필", "글씨나 그림을 그리는 물건",
                                                List.of("물을 마시는 물건", "머리에 쓰는 물건", "신발을 넣는 물건")),
                                        new VocabularySource(6L, "동생은 따뜻한 이불을 덮었어요.", "이불", "잘 때 몸을 덮는 물건",
                                                List.of("밥을 담는 물건", "손을 씻는 곳", "길을 건너는 곳"))
                                )
                        )
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        8L,
                        GameType.SOCIAL_SKILL,
                        new SocialSkillGameConfig(
                                2,
                                12,
                                socialSkillSources()
                        )
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        9L,
                        GameType.STAR_POSITION_MEMORY,
                        new StarPositionMemoryGameConfig(
                                3,
                                8,
                                List.of(101, 102, 103),
                                List.of(201, 202, 203)
                        )
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        10L,
                        GameType.DIGIT_SPAN,
                        new DigitSpanGameConfig(3, false)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        11L,
                        GameType.DIGIT_SPAN,
                        new DigitSpanGameConfig(3, true)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        12L,
                        GameType.HANOI,
                        new HanoiGameConfig(List.of(301, 302, 303, 304, 305), 3, false)
                ),
                new TrainingGameAssembler.GameConfigSpec<>(
                        13L,
                        GameType.GO_NOGO,
                        new GoNoGoGameConfig(2, List.of(401), List.of(501))
                )
        );

        return new StartTrainingSessionResponse(
                "started",
                trainingGameAssembler.assemble(selectedGames)
        );
    }

    private List<SocialSkillSource> socialSkillSources() {
        return List.of(
                socialSkillSource(1L, "친구가 넘어져서 울고 있어요.", "괜찮아? 내가 도와줄게."),
                socialSkillSource(2L, "친구가 새 장난감을 보여줬어요.", "멋지다. 나도 한번 봐도 될까?"),
                socialSkillSource(3L, "친구가 그림을 완성해서 보여줬어요.", "정말 열심히 그렸구나."),
                socialSkillSource(4L, "친구가 실수로 물을 쏟았어요.", "괜찮아. 같이 닦자."),
                socialSkillSource(5L, "친구가 같이 놀자고 말했어요.", "좋아. 같이 놀자."),
                socialSkillSource(6L, "친구가 내 말을 잘 못 들었어요.", "다시 말해줄게."),
                socialSkillSource(7L, "친구가 줄을 서고 있어요.", "내 차례를 기다릴게."),
                socialSkillSource(8L, "친구가 슬픈 표정을 짓고 있어요.", "무슨 일이 있었어?"),
                socialSkillSource(9L, "친구가 내 물건을 빌리고 싶어 해요.", "조심해서 써줘."),
                socialSkillSource(10L, "친구가 놀이 규칙을 몰라요.", "내가 알려줄게."),
                socialSkillSource(11L, "친구가 발표를 앞두고 긴장했어요.", "잘할 수 있어. 응원할게."),
                socialSkillSource(12L, "친구가 사과를 했어요.", "괜찮아. 다음엔 조심해줘.")
        );
    }

    private SocialSkillSource socialSkillSource(
            Long scenarioId,
            String characterASpeech,
            String correctSpeech
    ) {
        return new SocialSkillSource(
                scenarioId,
                "https://cdn.image/social/context_" + scenarioId + ".png",
                "https://cdn.audio/social/context_" + scenarioId + ".mp3",
                characterASpeech,
                List.of(
                        new SocialChoice(correctSpeech, SocialChoiceType.CORRECT, true),
                        new SocialChoice("나는 지금 다른 이야기를 하고 싶어.", SocialChoiceType.WEIRD, false),
                        new SocialChoice("네가 알아서 해.", SocialChoiceType.HOSTILE, false)
                )
        );
    }
}
