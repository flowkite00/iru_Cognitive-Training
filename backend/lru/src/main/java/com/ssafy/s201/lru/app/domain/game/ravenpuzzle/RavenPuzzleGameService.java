package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import com.ssafy.s201.lru.app.domain.game.support.AssetChoiceGameSupport;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.infrastructure.repository.GameAssetRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.VisualChoiceProblemRepository;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

@Service
public class RavenPuzzleGameService implements GamePayloadGenerator<RavenPuzzleGameConfig> {

    private static final int CHOICE_COUNT = 4;
    private static final String TEMP_IMAGE_URL = "https://picsum.photos/id/237/200/300";

    private final VisualChoiceProblemRepository visualChoiceProblemRepository;
    private final GameAssetRepository gameAssetRepository;
    private final GameAssetUrlService gameAssetUrlService;

    public RavenPuzzleGameService() {
        this.visualChoiceProblemRepository = null;
        this.gameAssetRepository = null;
        this.gameAssetUrlService = null;
    }

    @Autowired
    public RavenPuzzleGameService(
            VisualChoiceProblemRepository visualChoiceProblemRepository,
            GameAssetRepository gameAssetRepository,
            GameAssetUrlService gameAssetUrlService
    ) {
        this.visualChoiceProblemRepository = visualChoiceProblemRepository;
        this.gameAssetRepository = gameAssetRepository;
        this.gameAssetUrlService = gameAssetUrlService;
    }

    @Override
    public GameType supports() {
        return GameType.RAVEN_PUZZLE;
    }

    @Override
    public RavenPuzzleGameData generate(RavenPuzzleGameConfig config) {
        validate(config);

        if (config.gameId() != null && visualChoiceProblemRepository != null && gameAssetRepository != null) {
            return generateFromDatabase(config);
        }

        List<Integer> assetIds = AssetChoiceGameSupport.distinctAssetIds(config.assetIds());
        List<RavenPuzzleQuestion> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = AssetChoiceGameSupport.pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = AssetChoiceGameSupport.createChoices(
                    assetIds,
                    answerAssetId,
                    CHOICE_COUNT
            );

            questions.add(new RavenPuzzleQuestion(
                    order,
                    TEMP_IMAGE_URL,
                    toOptions(choiceAssetIds, answerAssetId)
            ));
        }

        return new RavenPuzzleGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                questions
        );
    }

    private RavenPuzzleGameData generateFromDatabase(RavenPuzzleGameConfig config) {
        List<VisualChoiceProblemRepository.VisualProblemRecord> problems =
                visualChoiceProblemRepository.findRandomActiveProblems(
                        config.gameId(),
                        config.difficultyLevel(),
                        config.problemCount()
                );
        if (problems.size() < config.problemCount()) {
            throw new IllegalArgumentException("Not enough active raven puzzle problems for the requested level");
        }

        Map<Long, List<VisualChoiceProblemRepository.VisualChoiceRecord>> choicesByProblemId =
                visualChoiceProblemRepository.findChoicesByProblemIds(
                                problems.stream()
                                        .map(VisualChoiceProblemRepository.VisualProblemRecord::problemId)
                                        .toList()
                        ).stream()
                        .collect(Collectors.groupingBy(VisualChoiceProblemRepository.VisualChoiceRecord::problemId));
        Map<Long, GameAssetRepository.ProblemAssetRecord> sourceAssetsByProblemId = findProblemAssets(problems);
        Map<Long, String> choiceImageUrlsByChoiceId = findChoiceImageUrls(choicesByProblemId);

        List<RavenPuzzleQuestion> questions = new ArrayList<>(problems.size());
        for (VisualChoiceProblemRepository.VisualProblemRecord problem : problems) {
            questions.add(toQuestion(
                    problem,
                    choicesByProblemId.get(problem.problemId()),
                    sourceAssetsByProblemId.get(problem.problemId()),
                    choiceImageUrlsByChoiceId
            ));
        }

        return new RavenPuzzleGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                questions
        );
    }

    private void validate(RavenPuzzleGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.gameId() == null) {
            AssetChoiceGameSupport.validateBaseConfig(
                    config.assetIds(),
                    config.difficultyLevel(),
                    config.problemCount(),
                    CHOICE_COUNT
            );
            return;
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
    }

    private List<RavenPuzzleOption> toOptions(List<Integer> choiceAssetIds, int answerAssetId) {
        List<RavenPuzzleOption> options = new ArrayList<>(choiceAssetIds.size());
        for (int index = 0; index < choiceAssetIds.size(); index++) {
            int choiceAssetId = choiceAssetIds.get(index);
            options.add(new RavenPuzzleOption(
                    choiceAssetId,
                    index,
                    TEMP_IMAGE_URL,
                    choiceAssetId == answerAssetId
            ));
        }
        return options;
    }

    private RavenPuzzleQuestion toQuestion(
            VisualChoiceProblemRepository.VisualProblemRecord problem,
            List<VisualChoiceProblemRepository.VisualChoiceRecord> choiceRecords,
            GameAssetRepository.ProblemAssetRecord sourceAsset,
            Map<Long, String> choiceImageUrlsByChoiceId
    ) {
        if (choiceRecords == null || choiceRecords.size() != CHOICE_COUNT) {
            throw new IllegalArgumentException("Raven puzzle choices do not match the expected choice count");
        }

        List<VisualChoiceProblemRepository.VisualChoiceRecord> orderedChoices = new ArrayList<>(choiceRecords);
        if (problem.shuffleEnabled()) {
            Collections.shuffle(orderedChoices, ThreadLocalRandom.current());
        }

        List<RavenPuzzleOption> options = new ArrayList<>(orderedChoices.size());
        for (int index = 0; index < orderedChoices.size(); index++) {
            VisualChoiceProblemRepository.VisualChoiceRecord choice = orderedChoices.get(index);
            options.add(new RavenPuzzleOption(
                    choice.choiceId(),
                    index,
                    choiceImageUrlsByChoiceId.getOrDefault(choice.choiceId(), TEMP_IMAGE_URL),
                    choice.isCorrect()
            ));
        }
        if (options.stream().noneMatch(RavenPuzzleOption::isAnswer)) {
            throw new IllegalArgumentException("Raven puzzle problem does not have a correct choice");
        }

        return new RavenPuzzleQuestion(
                Math.toIntExact(problem.problemId()),
                imageUrl(sourceAsset).orElse(TEMP_IMAGE_URL),
                options
        );
    }

    private Map<Long, GameAssetRepository.ProblemAssetRecord> findProblemAssets(
            List<VisualChoiceProblemRepository.VisualProblemRecord> problems
    ) {
        return gameAssetRepository.findProblemAssets(
                        problems.stream()
                                .map(VisualChoiceProblemRepository.VisualProblemRecord::problemId)
                                .toList(),
                        List.of("source")
                ).stream()
                .collect(Collectors.toMap(
                        GameAssetRepository.ProblemAssetRecord::problemId,
                        asset -> asset,
                        (left, right) -> left
                ));
    }

    private Map<Long, String> findChoiceImageUrls(
            Map<Long, List<VisualChoiceProblemRepository.VisualChoiceRecord>> choicesByProblemId
    ) {
        List<Long> choiceIds = choicesByProblemId.values().stream()
                .flatMap(List::stream)
                .map(VisualChoiceProblemRepository.VisualChoiceRecord::choiceId)
                .toList();

        return gameAssetRepository.findChoiceAssets(choiceIds, List.of("choice")).stream()
                .collect(Collectors.toMap(
                        GameAssetRepository.ChoiceAssetRecord::choiceId,
                        asset -> imageUrl(asset).orElse(TEMP_IMAGE_URL),
                        (left, right) -> left
                ));
    }

    private Optional<String> imageUrl(GameAssetRepository.ProblemAssetRecord asset) {
        if (asset == null || gameAssetUrlService == null) {
            return Optional.empty();
        }
        return Optional.of(gameAssetUrlService.getImageUrl(asset.bucketName(), asset.objectKey()));
    }

    private Optional<String> imageUrl(GameAssetRepository.ChoiceAssetRecord asset) {
        if (asset == null || gameAssetUrlService == null) {
            return Optional.empty();
        }
        return Optional.of(gameAssetUrlService.getImageUrl(asset.bucketName(), asset.objectKey()));
    }
}
