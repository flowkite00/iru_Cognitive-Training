package com.ssafy.s201.lru.app.service;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotEquals;
import static org.junit.jupiter.api.Assertions.assertTrue;

import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameConfig;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameData;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameService;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanProblem;
import com.ssafy.s201.lru.app.domain.game.hanoi.DiskInfo;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameConfig;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameData;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameService;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameConfig;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameData;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoGameService;
import com.ssafy.s201.lru.app.domain.game.gonogo.GoNoGoProblem;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameConfig;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameData;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameService;
import com.ssafy.s201.lru.app.domain.game.nback.NBackProblem;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameData;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixGameService;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixOption;
import com.ssafy.s201.lru.app.domain.game.ravenmatrix.RavenMatrixQuestion;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameConfig;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameData;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleGameService;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleOption;
import com.ssafy.s201.lru.app.domain.game.ravenpuzzle.RavenPuzzleQuestion;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameService;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechOption;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechQuestion;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameConfig;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameData;
import com.ssafy.s201.lru.app.domain.game.shadow.ShadowGameService;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoice;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoiceType;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameConfig;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameData;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameService;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillProblem;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillSource;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarInfo;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameConfig;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameData;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryGameService;
import com.ssafy.s201.lru.app.domain.game.starpositionmemory.StarPositionMemoryProblem;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameConfig;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameData;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundProblem;
import com.ssafy.s201.lru.app.domain.game.taponsound.TapOnSoundGameService;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameConfig;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameData;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyOption;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameService;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyProblem;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularySource;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import org.junit.jupiter.api.Test;

class AllGameGenerationTest {

    private final NBackGameService nBackGameService = new NBackGameService();
    private final ShadowGameService shadowGameService = new ShadowGameService(null, null, null);
    private final RavenMatrixGameService ravenMatrixGameService = new RavenMatrixGameService(null, null, null);
    private final RavenPuzzleGameService ravenPuzzleGameService = new RavenPuzzleGameService(null, null, null);
    private final TapOnSoundGameService tapOnSoundGameService = new TapOnSoundGameService();
    private final ReasoningSpeechGameService reasoningSpeechGameService = new ReasoningSpeechGameService();
    private final VocabularyGameService vocabularyGameService = new VocabularyGameService();
    private final SocialSkillGameService socialSkillGameService = new SocialSkillGameService(null, null, null);
    private final StarPositionMemoryGameService starPositionMemoryGameService = new StarPositionMemoryGameService();
    private final DigitSpanGameService digitSpanGameService = new DigitSpanGameService(null);
    private final HanoiGameService hanoiGameService = new HanoiGameService();
    private final GoNoGoGameService goNoGoGameService = new GoNoGoGameService();

    @Test
    void generatesNBackGame() {
        NBackGameData result = nBackGameService.generate(
                new NBackGameConfig(null, List.of(1, 2, 3), 3, 20, 950, 45, 65, 1, 2)
        );

        assertEquals(null, result.sessionId());
        assertEquals(3, result.difficultyLevel());
        assertEquals(20, result.problemCount());
        assertTrue(result.checkPer() >= 45 && result.checkPer() <= 65);
        assertEquals(950, result.answerTimeMs());
        assertEquals(22, result.questions().size());
        assertEquals(20, result.questions().stream().filter(NBackProblem::scored).count());
        assertEquals(2, result.questions().stream().filter(problem -> !problem.scored()).count());
        assertTrue(result.questions().subList(0, 2).stream().noneMatch(NBackProblem::scored));
        assertTrue(result.questions().subList(2, result.questions().size()).stream().allMatch(NBackProblem::scored));

        for (NBackProblem problem : result.questions()) {
            assertTrue(problem.assetId() >= 1 && problem.assetId() <= 3);
            assertTrue(problem.assetIndex() >= 0 && problem.assetIndex() <= 2);
            assertTrue(problem.backLevel() == 1 || problem.backLevel() == 2);
        }
    }

    @Test
    void generatesShadowGame() {
        ShadowGameData result = shadowGameService.generate(
                new ShadowGameConfig(null, null, List.of(1, 2, 3, 4, 5, 6), 4, 30, 6, 900)
        );

        assertEquals(4, result.difficultyLevel());
        assertEquals(30, result.problemCount());
        assertEquals(6, result.choiceCount());
        assertEquals(900, result.answerTimeMs());
        assertEquals(30, result.questions().size());

        assertTrue(result.questions().stream().allMatch(question -> question.options().size() == 6));
        assertTrue(result.questions().stream()
                .allMatch(question -> question.options().stream().anyMatch(option -> option.isAnswer())));
    }

    @Test
    void generatesRavenMatrixGame() {
        RavenMatrixGameData result = ravenMatrixGameService.generate(
                new RavenMatrixGameConfig(null, List.of(10, 11, 12, 13, 14, 15), 1, 10, 15000)
        );

        assertEquals(null, result.sessionId());
        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(15000, result.answerTimeMs());
        assertEquals(10, result.questions().size());

        for (RavenMatrixQuestion problem : result.questions()) {
            assertEquals(4, problem.options().size());
            assertEquals(1, problem.options().stream().filter(RavenMatrixOption::isAnswer).count());
            assertTrue(problem.options().stream().allMatch(option -> option.optionId() > 0));
        }
    }

    @Test
    void generatesRavenPuzzleGame() {
        RavenPuzzleGameData result = ravenPuzzleGameService.generate(
                new RavenPuzzleGameConfig(null, List.of(20, 21, 22, 23, 24, 25), 2, 10, 30000)
        );

        assertEquals(2, result.difficultyLevel());
        assertEquals(10, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(30000, result.answerTimeMs());
        assertEquals(10, result.questions().size());

        for (RavenPuzzleQuestion problem : result.questions()) {
            assertEquals(4, problem.options().size());
            assertEquals(1, problem.options().stream().filter(RavenPuzzleOption::isAnswer).count());
            assertTrue(problem.options().stream().allMatch(option -> option.optionId() > 0));
        }
    }

    @Test
    void generatesTapOnSoundGame() {
        TapOnSoundGameData result = tapOnSoundGameService.generate(
                new TapOnSoundGameConfig(5, 60, 75, 1000, 4500, 600)
        );

        assertEquals(5, result.difficultyLevel());
        assertEquals(60, result.problemCount());
        assertEquals(75, result.goRate());
        assertEquals(600, result.responseTimeMs());
        assertEquals(1000, result.minJitterMs());
        assertEquals(4500, result.maxJitterMs());
        assertEquals(60, result.questions().size());
        assertTrue(result.questions().stream().allMatch(problem -> problem.jitterMs() >= 1000 && problem.jitterMs() <= 4500));
    }

    @Test
    void generatesReasoningSpeechGame() {
        ReasoningSpeechGameData result = reasoningSpeechGameService.generate(
                new ReasoningSpeechGameConfig(
                        null,
                        null,
                        3,
                        6,
                        4,
                        240000,
                        List.of(
                                new ReasoningSpeechSource("question-1", "answer-1"),
                                new ReasoningSpeechSource("question-2", "answer-2"),
                                new ReasoningSpeechSource("question-3", "answer-3"),
                                new ReasoningSpeechSource("question-4", "answer-4"),
                                new ReasoningSpeechSource("question-5", "answer-5"),
                                new ReasoningSpeechSource("question-6", "answer-6"),
                                new ReasoningSpeechSource("question-7", "answer-7")
                        )
                )
        );

        assertEquals(null, result.sessionId());
        assertEquals(3, result.difficultyLevel());
        assertEquals(6, result.problemCount());
        assertEquals(240000, result.answerTimeMs());
        assertEquals(6, result.questions().size());

        for (ReasoningSpeechQuestion question : result.questions()) {
            assertEquals(4, question.options().size());
            assertEquals(1, question.options().stream().filter(ReasoningSpeechOption::isAnswer).count());
            assertTrue(question.question().startsWith("question-"));
            for (int optionOrder = 0; optionOrder < question.options().size(); optionOrder++) {
                ReasoningSpeechOption option = question.options().get(optionOrder);
                assertEquals(optionOrder, option.optionOrder());
                assertTrue(option.optionText() != null && !option.optionText().isBlank());
            }
        }
    }

    @Test
    void generatesVocabularyComprehensionGame() {
        VocabularyGameData result = vocabularyGameService.generate(
                new VocabularyGameConfig(
                        null,
                        null,
                        2,
                        6,
                        20,
                        10,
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
                                        List.of("밥을 담는 물건", "손을 씻는 곳", "길을 건너는 곳")),
                                new VocabularySource(7L, "아빠는 병원에서 진료를 받았어요.", "병원", "아픈 사람이 치료받는 곳",
                                        List.of("운동 경기를 하는 곳", "과자를 파는 곳", "편지를 보내는 곳"))
                        )
                )
        );

        assertEquals(2, result.difficultyLevel());
        assertEquals(6, result.problemCount());
        assertEquals(4, result.choiceCount());
        assertEquals(180, result.totalSessionTime());
        assertEquals(20000, result.answerTimeMs());
        assertEquals(10000, result.sttTimeMs());
        assertEquals(6, result.questions().size());

        for (VocabularyProblem problem : result.questions()) {
            assertEquals(4, problem.options().size());
            assertTrue(problem.question() != null && !problem.question().isBlank());
            assertEquals(1, problem.options().stream().filter(VocabularyOption::isAnswer).count());
        }
    }

    @Test
    void generatesSocialSkillGame() {
        SocialSkillGameData result = socialSkillGameService.generate(
                new SocialSkillGameConfig(
                        null,
                        null,
                        2,
                        12,
                        15,
                        socialSkillSources()
                )
        );

        assertEquals(2, result.difficultyLevel());
        assertEquals(12, result.problemCount());
        assertEquals(3, result.choiceCount());
        assertEquals(180, result.totalSessionTime());
        assertEquals(15000, result.answerTimeMs());
        assertEquals(12, result.questions().size());

        for (SocialSkillProblem problem : result.questions()) {
            assertEquals(3, problem.options().size());
            assertEquals(1, problem.options().stream().filter(SocialChoice::isAnswer).count());
            assertTrue(problem.options().stream()
                    .filter(SocialChoice::isAnswer)
                    .allMatch(choice -> choice.type() == SocialChoiceType.CORRECT));

            Set<SocialChoiceType> choiceTypes = EnumSet.noneOf(SocialChoiceType.class);
            problem.options().stream()
                    .map(SocialChoice::type)
                    .forEach(choiceTypes::add);
            assertEquals(EnumSet.allOf(SocialChoiceType.class), choiceTypes);
        }
    }

    @Test
    void generatesStarPositionMemoryGame() {
        StarPositionMemoryGameData result = starPositionMemoryGameService.generate(
                new StarPositionMemoryGameConfig(
                        null,
                        3,
                        8,
                        4,
                        true,
                        1700,
                        22000,
                        List.of(101, 102, 103),
                        List.of(201, 202, 203)
                )
        );

        assertEquals(null, result.sessionId());
        assertEquals(3, result.difficultyLevel());
        assertEquals(8, result.problemCount());
        assertEquals(180, result.totalSessionTime());
        assertEquals(4, result.itemCount());
        assertEquals(true, result.hasDistractor());
        assertEquals(1700, result.displayTimeMs());
        assertEquals(22000, result.responseTimeMs());
        assertEquals(8, result.questions().size());

        for (StarPositionMemoryProblem problem : result.questions()) {
            assertEquals(5, problem.positions().size());
            assertEquals(4, problem.answerSequence().size());
            assertEquals(1, problem.positions().stream().filter(star -> !star.target()).count());
            assertTrue(problem.positions().stream()
                    .map(StarInfo::index)
                    .allMatch(index -> index >= 0 && index <= 4));
            assertTrue(problem.positions().stream()
                    .filter(StarInfo::target)
                    .map(StarInfo::index)
                    .toList()
                    .containsAll(problem.answerSequence()));
        }
    }

    @Test
    void generatesForwardDigitSpanGame() {
        DigitSpanGameData result = digitSpanGameService.generate(
                new DigitSpanGameConfig(null, 3, 4, 3, 4, 3, 22000, 30000)
        );

        assertEquals(null, result.sessionId());
        assertEquals(3, result.difficultyLevel());
        assertEquals(180, result.totalSessionTime());
        assertEquals(4, result.forwardProblemCount());
        assertEquals(3, result.backwardProblemCount());
        assertEquals(4, result.forwardSpan());
        assertEquals(3, result.backwardSpan());
        assertEquals(22000, result.forwardResponseTimeMs());
        assertEquals(30000, result.backwardResponseTimeMs());
        assertEquals(7, result.questions().size());

        for (int index = 0; index < result.forwardProblemCount(); index++) {
            DigitSpanProblem problem = result.questions().get(index);
            assertEquals("forward", problem.mode());
            assertEquals(4, problem.digitSequence().size());
            assertEquals(problem.digitSequence(), problem.answerSequence());
            assertEquals(problem.digitSequence().size(), problem.digitSequence().stream().distinct().count());
            assertTrue(problem.digitSequence().stream().allMatch(digit -> digit >= 1 && digit <= 9));
        }

        for (int index = result.forwardProblemCount(); index < result.questions().size(); index++) {
            DigitSpanProblem problem = result.questions().get(index);
            List<Integer> reversed = new java.util.ArrayList<>(problem.digitSequence());
            java.util.Collections.reverse(reversed);

            assertEquals("backward", problem.mode());
            assertEquals(3, problem.digitSequence().size());
            assertEquals(reversed, problem.answerSequence());
            assertNotEquals(problem.digitSequence(), problem.answerSequence());
            assertEquals(problem.digitSequence().size(), problem.digitSequence().stream().distinct().count());
            assertTrue(problem.digitSequence().stream().allMatch(digit -> digit >= 1 && digit <= 9));
        }
    }

    @Test
    void generatesHanoiGame() {
        HanoiGameData result = hanoiGameService.generate(
                new HanoiGameConfig(null, List.of(301, 302, 303, 304, 305), 3, false, 4, 15, 300000)
        );

        assertEquals(null, result.sessionId());
        assertEquals(3, result.difficultyLevel());
        assertEquals(4, result.diskCount());
        assertEquals(false, result.reverseMode());
        assertEquals(15, result.minMoves());
        assertTrue(result.startPeg() >= 0 && result.startPeg() <= 2);
        assertTrue(result.targetPeg() >= 0 && result.targetPeg() <= 2);
        assertNotEquals(result.startPeg(), result.targetPeg());
        assertEquals(4, result.disks().size());
        assertEquals(300000, result.timeLimitMs());
        assertEquals(result.disks().size(), result.disks().stream().map(DiskInfo::diskId).distinct().count());

        for (int order = 0; order < result.disks().size(); order++) {
            assertEquals(order + 1, result.disks().get(order).sizeOrder());
            assertTrue(result.disks().get(order).colorCode().startsWith("#"));
        }
    }

    @Test
    void generatesGoNoGoGame() {
        GoNoGoGameData result = goNoGoGameService.generate(
                new GoNoGoGameConfig(null, 2, 40, 80, 800, 1200, List.of(401), List.of(501))
        );
        assertEquals(null, result.sessionId());
        assertEquals(2, result.difficultyLevel());
        assertEquals(40, result.problemCount());
        assertEquals(80, result.goRate());
        assertEquals(800, result.sdMs());
        assertEquals(1200, result.isiMs());
        assertEquals(40, result.questions().size());

        long goCount = result.questions().stream()
                .filter(GoNoGoProblem::go)
                .count();
        long noGoCount = result.questions().stream()
                .filter(problem -> !problem.go())
                .count();

        assertEquals(32, goCount);
        assertEquals(8, noGoCount);

        for (GoNoGoProblem problem : result.questions()) {
            assertTrue(problem.order() >= 0 && problem.order() < 40);
        }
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
