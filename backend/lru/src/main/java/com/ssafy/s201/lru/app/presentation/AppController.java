package com.ssafy.s201.lru.app.presentation;

import com.ssafy.s201.lru.app.application.GameDefinitionConfigMapper;
import com.ssafy.s201.lru.app.application.GameDefinitionService;
import com.ssafy.s201.lru.app.application.AppTrainingSessionService;
import com.ssafy.s201.lru.app.application.ReasoningSpeechResultService;
import com.ssafy.s201.lru.app.application.TrainingGameAssembler;
import com.ssafy.s201.lru.app.domain.GameDefinition;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoice;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoiceType;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillSource;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularySource;
import com.ssafy.s201.lru.app.presentation.dto.ActiveTrainingSessionResponse;
import com.ssafy.s201.lru.app.presentation.dto.DigitSpanResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.DigitSpanResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.GoNogoResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.GoNogoResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.HanoiResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.HanoiResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.ChildRewardResponse;
import com.ssafy.s201.lru.app.presentation.dto.NBackResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.NBackResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.RavenMatrixResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.RavenMatrixResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.RavenPuzzleResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.RavenPuzzleResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.ReasoningSpeechResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.ReasoningSpeechResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.ShadowResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.ShadowResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.SocialSkillResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.SocialSkillResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.StarPositionMemoryResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.StarPositionMemoryResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.CreateTrainingSessionRequest;
import com.ssafy.s201.lru.app.presentation.dto.StartTrainingSessionRequest;
import com.ssafy.s201.lru.app.presentation.dto.StartTrainingSessionResponse;
import com.ssafy.s201.lru.app.presentation.dto.TapOnSoundResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.TapOnSoundResultResponse;
import com.ssafy.s201.lru.app.presentation.dto.TrainingSessionRewardRequest;
import com.ssafy.s201.lru.app.presentation.dto.TrainingSessionRewardResponse;
import com.ssafy.s201.lru.app.presentation.dto.ValidateSerialRequest;
import com.ssafy.s201.lru.app.presentation.dto.ValidateSerialResponse;
import com.ssafy.s201.lru.app.presentation.dto.VocabularyResultRequest;
import com.ssafy.s201.lru.app.presentation.dto.VocabularyResultResponse;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/app")
public class AppController {

    private static final Logger log = LoggerFactory.getLogger(AppController.class);

    private static final Set<GameType> TEST_GAME_TYPES = Set.of(
            GameType.TAP_ON_SOUND,
            GameType.SHADOW,
            GameType.REASONING_SPEECH,
            GameType.RAVEN_MATRIX,
            GameType.RAVEN_PUZZLE,
            GameType.N_BACK
    );

    private final TrainingGameAssembler trainingGameAssembler;
    private final GameDefinitionService gameDefinitionService;
    private final GameDefinitionConfigMapper gameDefinitionConfigMapper;
    private final AppTrainingSessionService appTrainingSessionService;
    private final ReasoningSpeechResultService reasoningSpeechResultService;

    public AppController(
            TrainingGameAssembler trainingGameAssembler,
            GameDefinitionService gameDefinitionService,
            GameDefinitionConfigMapper gameDefinitionConfigMapper,
            AppTrainingSessionService appTrainingSessionService,
            ReasoningSpeechResultService reasoningSpeechResultService
    ) {
        this.trainingGameAssembler = trainingGameAssembler;
        this.gameDefinitionService = gameDefinitionService;
        this.gameDefinitionConfigMapper = gameDefinitionConfigMapper;
        this.appTrainingSessionService = appTrainingSessionService;
        this.reasoningSpeechResultService = reasoningSpeechResultService;
    }

    @GetMapping("/games")
    public List<GameDefinition> getActiveGames() {
        return gameDefinitionService.getActiveSupportedGames();
    }

    @PostMapping("/training-sessions/start")
    public StartTrainingSessionResponse startTrainingSession(
            @RequestBody StartTrainingSessionRequest request
    ) {
        return appTrainingSessionService.startTrainingSession(
                request,
                reasoningSpeechSources(),
                vocabularySources(),
                socialSkillSources()
        );
    }

    @PostMapping("/training-sessions/validate-serial")
    public ValidateSerialResponse validateSerial(
            @RequestBody ValidateSerialRequest request
    ) {
        return appTrainingSessionService.validateSerial(request);
    }

    @GetMapping("/children/{childId}/reward")
    public ChildRewardResponse getChildReward(
            @PathVariable Long childId
    ) {
        return appTrainingSessionService.getChildReward(childId);
    }

    @GetMapping("/children/{childId}/reward-progress")
    public ChildRewardResponse getChildRewardProgress(
            @PathVariable Long childId
    ) {
        return appTrainingSessionService.getChildReward(childId);
    }

    @GetMapping("/children/{childId}/training-sessions/active")
    public ActiveTrainingSessionResponse getActiveTrainingSession(
            @PathVariable Long childId
    ) {
        return appTrainingSessionService.getActiveTrainingSession(
                childId,
                reasoningSpeechSources(),
                vocabularySources(),
                socialSkillSources()
        );
    }

    @PostMapping("/training-sessions/{trainingSessionId}/reward")
    public TrainingSessionRewardResponse rewardTrainingSession(
            @PathVariable Long trainingSessionId,
            @RequestBody TrainingSessionRewardRequest request
    ) {
        return appTrainingSessionService.rewardTrainingSession(trainingSessionId, request);
    }

    @PostMapping("/training-sessions")
    public StartTrainingSessionResponse createTrainingSession(
            @RequestBody CreateTrainingSessionRequest request
    ) {
        return appTrainingSessionService.createTrainingSession(
                request,
                reasoningSpeechSources(),
                vocabularySources(),
                socialSkillSources()
        );
    }

    @GetMapping("/training-sessions/test")
    public StartTrainingSessionResponse getTestTrainingSession() {
        List<GameDefinition> activeGames = gameDefinitionService.getActiveSupportedGames().stream()
                .filter(game -> TEST_GAME_TYPES.contains(game.gameType()))
                .toList();

        List<TrainingGameAssembler.GameConfigSpec<?>> selectedGames = buildSpecs(
                activeGames,
                Map.ofEntries(
                        Map.entry(GameType.TAP_ON_SOUND, 3),
                        Map.entry(GameType.SHADOW, 3),
                        Map.entry(GameType.REASONING_SPEECH, 3),
                        Map.entry(GameType.RAVEN_MATRIX, 3),
                        Map.entry(GameType.RAVEN_PUZZLE, 3),
                        Map.entry(GameType.N_BACK, 3)
                )
        );

        return new StartTrainingSessionResponse(
                "test_started",
                trainingGameAssembler.assemble(selectedGames)
        );
    }

    @PostMapping("/games/tap-on-sound/results")
    public TapOnSoundResultResponse receiveTapOnSoundResults(
            @RequestBody TapOnSoundResultRequest request
    ) {
        List<TapOnSoundResultRequest.TapOnSoundTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received tap-on-sound result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (TapOnSoundResultRequest.TapOnSoundTrialResult result : results) {
            log.info(
                    "TapOnSoundTrialResult(sessionId={}, trialIndex={}, stimulusType={}, response={}, reactionTimeMs={}, isAnticipatory={}, outcome={})",
                    request.sessionId(),
                    result.trialIndex(),
                    result.stimulusType(),
                    result.response(),
                    result.reactionTimeMs(),
                    result.isAnticipatory(),
                    result.outcome()
            );
        }

        return new TapOnSoundResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/shadow/results")
    public ShadowResultResponse receiveShadowResults(
            @RequestBody ShadowResultRequest request
    ) {
        List<ShadowResultRequest.ShadowTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received shadow result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (ShadowResultRequest.ShadowTrialResult result : results) {
            log.info(
                    "ShadowTrialResult(sessionId={}, questionId={}, selectedOptionId={}, isCorrect={}, reactionTimeMs={}, isTimeout={})",
                    request.sessionId(),
                    result.questionId(),
                    result.selectedOptionId(),
                    result.isCorrect(),
                    result.reactionTimeMs(),
                    result.isTimeout()
            );
        }

        return new ShadowResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/n-back/results")
    public NBackResultResponse receiveNBackResults(
            @RequestBody NBackResultRequest request
    ) {
        List<NBackResultRequest.NBackTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received n-back result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (NBackResultRequest.NBackTrialResult result : results) {
            log.info(
                    "NBackTrialResult(sessionId={}, trialIndex={}, response={}, isCorrect={}, reactionTimeMs={}, outcome={})",
                    request.sessionId(),
                    result.trialIndex(),
                    result.response(),
                    result.isCorrect(),
                    result.reactionTimeMs(),
                    result.outcome()
            );
        }

        return new NBackResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/reasoning-speech/results")
    public ReasoningSpeechResultResponse receiveReasoningSpeechResults(
            @RequestBody ReasoningSpeechResultRequest request
    ) {
        List<ReasoningSpeechResultRequest.ReasoningSpeechTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received reasoning-speech result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (ReasoningSpeechResultRequest.ReasoningSpeechTrialResult result : results) {
            log.info(
                    "ReasoningSpeechTrialResult(sessionId={}, orderNo={}, problemId={}, questionId={}, selectedOptionId={}, isCorrect={}, durationMs={}, trialIndex={}, sttText={})",
                    request.sessionId(),
                    result.orderNo(),
                    result.problemId(),
                    result.resolvedQuestionId(),
                    result.resolvedSelectedOptionId(),
                    result.isCorrect(),
                    result.resolvedDurationMs(),
                    result.resolvedTrialIndex(),
                    result.resolvedSttText()
            );
        }

        return reasoningSpeechResultService.saveResults(request);
    }

    @PostMapping("/games/raven-matrix/results")
    public RavenMatrixResultResponse receiveRavenMatrixResults(
            @RequestBody RavenMatrixResultRequest request
    ) {
        List<RavenMatrixResultRequest.RavenMatrixTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received raven-matrix result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (RavenMatrixResultRequest.RavenMatrixTrialResult result : results) {
            log.info(
                    "RavenMatrixTrialResult(sessionId={}, questionId={}, selectedOptionId={}, isCorrect={}, responseTimeMs={})",
                    request.sessionId(),
                    result.questionId(),
                    result.selectedOptionId(),
                    result.isCorrect(),
                    result.responseTimeMs()
            );
        }

        return new RavenMatrixResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/raven-puzzle/results")
    public RavenPuzzleResultResponse receiveRavenPuzzleResults(
            @RequestBody RavenPuzzleResultRequest request
    ) {
        List<RavenPuzzleResultRequest.PuzzleMatchTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received raven-puzzle result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (RavenPuzzleResultRequest.PuzzleMatchTrialResult result : results) {
            log.info(
                    "PuzzleMatchTrialResult(sessionId={}, questionId={}, selectedOptionId={}, isCorrect={}, responseTimeMs={})",
                    request.sessionId(),
                    result.questionId(),
                    result.selectedOptionId(),
                    result.isCorrect(),
                    result.responseTimeMs()
            );
        }

        return new RavenPuzzleResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/go-nogo/results")
    public GoNogoResultResponse receiveGoNogoResults(
            @RequestBody GoNogoResultRequest request
    ) {
        List<GoNogoResultRequest.GoNogoTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received go-nogo result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (GoNogoResultRequest.GoNogoTrialResult result : results) {
            log.info(
                    "GoNogoTrialResult(sessionId={}, trialIndex={}, stimulusType={}, response={}, isCorrect={}, reactionTimeMs={}, outcome={})",
                    request.sessionId(),
                    result.trialIndex(),
                    result.stimulusType(),
                    result.response(),
                    result.isCorrect(),
                    result.reactionTimeMs(),
                    result.outcome()
            );
        }

        return new GoNogoResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/star-position-memory/results")
    public StarPositionMemoryResultResponse receiveStarPositionMemoryResults(
            @RequestBody StarPositionMemoryResultRequest request
    ) {
        List<StarPositionMemoryResultRequest.StarPositionMemoryTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received star-position-memory result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (StarPositionMemoryResultRequest.StarPositionMemoryTrialResult result : results) {
            log.info(
                    "StarPositionMemoryTrialResult(sessionId={}, trialIndex={}, selectedSequence={}, isCorrect={}, correctSteps={}, reactionTimeMs={})",
                    request.sessionId(),
                    result.trialIndex(),
                    result.selectedSequence(),
                    result.isCorrect(),
                    result.correctSteps(),
                    result.reactionTimeMs()
            );
        }

        return new StarPositionMemoryResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/digit-span/results")
    public DigitSpanResultResponse receiveDigitSpanResults(
            @RequestBody DigitSpanResultRequest request
    ) {
        List<DigitSpanResultRequest.DigitSpanTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received digit-span result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (DigitSpanResultRequest.DigitSpanTrialResult result : results) {
            log.info(
                    "DigitSpanTrialResult(sessionId={}, trialIndex={}, mode={}, selectedSequence={}, isCorrect={}, correctSteps={}, reactionTimeMs={})",
                    request.sessionId(),
                    result.trialIndex(),
                    result.mode(),
                    result.selectedSequence(),
                    result.isCorrect(),
                    result.correctSteps(),
                    result.reactionTimeMs()
            );
        }

        return new DigitSpanResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/social-skill/results")
    public SocialSkillResultResponse receiveSocialSkillResults(
            @RequestBody SocialSkillResultRequest request
    ) {
        List<SocialSkillResultRequest.SocialSkillTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received social-skill result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (SocialSkillResultRequest.SocialSkillTrialResult result : results) {
            log.info(
                    "SocialSkillTrialResult(sessionId={}, questionId={}, selectedOptionOrder={}, selectedType={}, isCorrect={}, responseTimeMs={})",
                    request.sessionId(),
                    result.questionId(),
                    result.selectedOptionOrder(),
                    result.selectedType(),
                    result.isCorrect(),
                    result.responseTimeMs()
            );
        }

        return new SocialSkillResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/vocabulary-comprehension/results")
    public VocabularyResultResponse receiveVocabularyResults(
            @RequestBody VocabularyResultRequest request
    ) {
        List<VocabularyResultRequest.VocabularyTrialResult> results =
                request.results() == null ? List.of() : request.results();

        log.info(
                "Received vocabulary-comprehension result: sessionId={}, resultCount={}",
                request.sessionId(),
                results.size()
        );
        for (VocabularyResultRequest.VocabularyTrialResult result : results) {
            log.info(
                    "VocabularyTrialResult(sessionId={}, questionId={}, selectedOptionOrder={}, isCorrect={}, responseTimeMs={}, sttText={}, sttDurationMs={})",
                    request.sessionId(),
                    result.questionId(),
                    result.selectedOptionOrder(),
                    result.isCorrect(),
                    result.responseTimeMs(),
                    result.sttText(),
                    result.sttDurationMs()
            );
        }

        return new VocabularyResultResponse(
                "received",
                request.sessionId(),
                results.size()
        );
    }

    @PostMapping("/games/hanoi/results")
    public HanoiResultResponse receiveHanoiResults(
            @RequestBody HanoiResultRequest request
    ) {
        log.info(
                "Received hanoi result: sessionId={}, resultCount={}",
                request.sessionId(),
                1
        );
        log.info(
                "HanoiResult(sessionId={}, totalMoves={}, initialRtMs={}, invalidMoveCount={}, elapsedTimeMs={}, isSuccess={})",
                request.sessionId(),
                request.totalMoves(),
                request.initialRtMs(),
                request.invalidMoveCount(),
                request.elapsedTimeMs(),
                request.isSuccess()
        );

        return new HanoiResultResponse(
                "received",
                request.sessionId(),
                1
        );
    }

    private List<TrainingGameAssembler.GameConfigSpec<?>> buildSpecs(
            List<GameDefinition> activeGames,
            Map<GameType, Integer> difficultyLevels
    ) {
        return gameDefinitionConfigMapper.toSpecs(
                activeGames,
                difficultyLevels,
                reasoningSpeechSources(),
                vocabularySources(),
                socialSkillSources()
        );
    }

    private List<ReasoningSpeechSource> reasoningSpeechSources() {
        return List.of(
                new ReasoningSpeechSource("컵이 엎어져 있어서 물이 샜어요. 왜 그랬을까요?", "컵을 건드렸기 때문이에요."),
                new ReasoningSpeechSource("비가 와서 길바닥이 젖었어요. 왜 그럴까요?", "빗물이 내렸기 때문이에요."),
                new ReasoningSpeechSource("전등을 켰더니 방이 밝아졌어요. 왜일까요?", "불이 켜졌기 때문이에요."),
                new ReasoningSpeechSource("얼음을 밖에 두었더니 작아졌어요. 왜 그럴까요?", "녹았기 때문이에요."),
                new ReasoningSpeechSource("바람이 불어서 나뭇잎이 흔들렸어요. 왜일까요?", "바람이 닿았기 때문이에요."),
                new ReasoningSpeechSource("문을 열었더니 소리가 들렸어요. 왜 그럴까요?", "밖의 소리가 들어왔기 때문이에요."),
                new ReasoningSpeechSource("풍선을 놓쳤더니 위로 올라갔어요. 왜일까요?", "가벼워서 떠올랐기 때문이에요.")
        );
    }

    private List<VocabularySource> vocabularySources() {
        return List.of(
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
                socialSkillSource(12L, "친구가 사과를 했어요.", "괜찮아. 다음엔 조심해줘."),
                socialSkillSource(13L, "친구가 내 옆에 앉아도 되는지 물었어요.", "응, 여기 앉아도 돼."),
                socialSkillSource(14L, "친구가 같이 블록을 쌓자고 했어요.", "좋아. 내가 이쪽을 만들게."),
                socialSkillSource(15L, "친구가 자기 이야기를 들어달라고 했어요.", "응, 네 이야기를 들어볼게.")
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
