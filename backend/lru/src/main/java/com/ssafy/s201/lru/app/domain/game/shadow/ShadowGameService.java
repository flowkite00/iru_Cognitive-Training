package com.ssafy.s201.lru.app.domain.game.shadow;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.infrastructure.repository.GameAssetRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.ShadowProblemRepository;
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
public class ShadowGameService implements GamePayloadGenerator<ShadowGameConfig> {

    private static final String TEMP_IMAGE_URL = "https://picsum.photos/id/237/200/300";

    private final ShadowProblemRepository shadowProblemRepository;
    private final GameAssetRepository gameAssetRepository;
    private final GameAssetUrlService gameAssetUrlService;

    public ShadowGameService() {
        this.shadowProblemRepository = null;
        this.gameAssetRepository = null;
        this.gameAssetUrlService = null;
    }

    @Autowired
    public ShadowGameService(
            ShadowProblemRepository shadowProblemRepository,
            GameAssetRepository gameAssetRepository,
            GameAssetUrlService gameAssetUrlService
    ) {
        this.shadowProblemRepository = shadowProblemRepository;
        this.gameAssetRepository = gameAssetRepository;
        this.gameAssetUrlService = gameAssetUrlService;
    }

    @Override
    public GameType supports() {
        return GameType.SHADOW;
    }

    @Override
    public ShadowGameData generate(ShadowGameConfig config) {
        validate(config);

        if (config.gameId() != null && shadowProblemRepository != null) {
            return generateFromDatabase(config);
        }

        return generateFromAssets(config);
    }

    private ShadowGameData generateFromDatabase(ShadowGameConfig config) {
        List<ShadowProblemRepository.ShadowProblemRecord> problems = shadowProblemRepository.findRandomActiveProblems(
                config.gameId(),
                config.difficultyLevel(),
                config.problemCount()
        );
        if (problems.size() < config.problemCount()) {
            throw new IllegalArgumentException("Not enough active shadow problems for the requested level");
        }

        Map<Long, List<ShadowProblemRepository.ShadowChoiceRecord>> choicesByProblemId = shadowProblemRepository.findChoicesByProblemIds(
                        problems.stream()
                                .map(ShadowProblemRepository.ShadowProblemRecord::problemId)
                                .toList()
                ).stream()
                .collect(Collectors.groupingBy(ShadowProblemRepository.ShadowChoiceRecord::problemId));

        Map<Long, GameAssetRepository.ProblemAssetRecord> sourceAssetsByProblemId = findProblemAssets(problems, "source");
        Map<Long, String> choiceImageUrlsByChoiceId = findChoiceImageUrls(choicesByProblemId);

        List<ShadowQuestion> questions = problems.stream()
                .map(problem -> toQuestion(
                        problem,
                        choicesByProblemId.get(problem.problemId()),
                        config.choiceCount(),
                        sourceAssetsByProblemId.get(problem.problemId()),
                        choiceImageUrlsByChoiceId
                ))
                .toList();

        return new ShadowGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.choiceCount(),
                config.problemCount(),
                config.answerTimeMs(),
                questions
        );
    }

    private ShadowGameData generateFromAssets(ShadowGameConfig config) {
        List<Integer> assetIds = config.assetIds().stream()
                .distinct()
                .toList();
        List<ShadowQuestion> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < config.problemCount(); order++) {
            int answerAssetId = pickRandomAsset(assetIds);
            List<Integer> choiceAssetIds = createChoices(assetIds, answerAssetId, config.choiceCount());

            questions.add(new ShadowQuestion(
                    (long) answerAssetId,
                    TEMP_IMAGE_URL,
                    toFallbackOptions(choiceAssetIds, answerAssetId)
            ));
        }

        return new ShadowGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.choiceCount(),
                config.problemCount(),
                config.answerTimeMs(),
                questions
        );
    }

    private void validate(ShadowGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.gameId() == null && (config.assetIds() == null || config.assetIds().isEmpty())) {
            throw new IllegalArgumentException("assetIds must not be empty");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.choiceCount() <= 1) {
            throw new IllegalArgumentException("choiceCount must be greater than 1");
        }
        if (config.answerTimeMs() <= 0) {
            throw new IllegalArgumentException("answerTimeMs must be positive");
        }
        if (config.gameId() == null) {
            long distinctAssetCount = config.assetIds().stream()
                    .distinct()
                    .count();
            if (distinctAssetCount < config.choiceCount()) {
            throw new IllegalArgumentException(
                    "assetIds must contain at least " + config.choiceCount() + " distinct assets for difficulty "
                            + config.difficultyLevel()
            );
            }
        }
    }

    private List<Integer> createChoices(
            List<Integer> assetIds,
            int answerAssetId,
            int choiceCount
    ) {
        List<Integer> distractors = new ArrayList<>(assetIds.stream()
                .filter(assetId -> assetId != answerAssetId)
                .toList());
        Collections.shuffle(distractors);

        List<Integer> choices = new ArrayList<>(choiceCount);
        choices.add(answerAssetId);
        choices.addAll(distractors.subList(0, choiceCount - 1));
        Collections.shuffle(choices);
        return choices;
    }

    private ShadowQuestion toQuestion(
            ShadowProblemRepository.ShadowProblemRecord problem,
            List<ShadowProblemRepository.ShadowChoiceRecord> choiceRecords,
            int expectedChoiceCount,
            GameAssetRepository.ProblemAssetRecord sourceAsset,
            Map<Long, String> choiceImageUrlsByChoiceId
    ) {
        if (choiceRecords == null || choiceRecords.size() != expectedChoiceCount) {
            throw new IllegalArgumentException("Shadow problem choices do not match the expected choice count");
        }

        List<ShadowProblemRepository.ShadowChoiceRecord> orderedChoices = new ArrayList<>(choiceRecords);
        if (problem.shuffleEnabled()) {
            Collections.shuffle(orderedChoices);
        }

        List<ShadowOption> options = new ArrayList<>(orderedChoices.size());
        for (int optionOrder = 0; optionOrder < orderedChoices.size(); optionOrder++) {
            ShadowProblemRepository.ShadowChoiceRecord choice = orderedChoices.get(optionOrder);
            options.add(new ShadowOption(
                    choice.choiceId(),
                    choiceImageUrlsByChoiceId.getOrDefault(choice.choiceId(), TEMP_IMAGE_URL),
                    optionOrder,
                    choice.isCorrect()
            ));
        }

        return new ShadowQuestion(
                problem.problemId(),
                imageUrl(sourceAsset).orElse(TEMP_IMAGE_URL),
                options
        );
    }

    private Map<Long, GameAssetRepository.ProblemAssetRecord> findProblemAssets(
            List<ShadowProblemRepository.ShadowProblemRecord> problems,
            String role
    ) {
        if (gameAssetRepository == null) {
            return Map.of();
        }

        return gameAssetRepository.findProblemAssets(
                        problems.stream()
                                .map(ShadowProblemRepository.ShadowProblemRecord::problemId)
                                .toList(),
                        List.of(role)
                ).stream()
                .collect(Collectors.toMap(
                        GameAssetRepository.ProblemAssetRecord::problemId,
                        asset -> asset,
                        (left, right) -> left
                ));
    }

    private Map<Long, String> findChoiceImageUrls(
            Map<Long, List<ShadowProblemRepository.ShadowChoiceRecord>> choicesByProblemId
    ) {
        if (gameAssetRepository == null) {
            return Map.of();
        }

        List<Long> choiceIds = choicesByProblemId.values().stream()
                .flatMap(List::stream)
                .map(ShadowProblemRepository.ShadowChoiceRecord::choiceId)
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

    private List<ShadowOption> toFallbackOptions(
            List<Integer> choiceAssetIds,
            int answerAssetId
    ) {
        List<ShadowOption> options = new ArrayList<>(choiceAssetIds.size());
        for (int optionOrder = 0; optionOrder < choiceAssetIds.size(); optionOrder++) {
            int choiceAssetId = choiceAssetIds.get(optionOrder);
            options.add(new ShadowOption(
                    (long) choiceAssetId,
                    TEMP_IMAGE_URL,
                    optionOrder,
                    choiceAssetId == answerAssetId
            ));
        }
        return options;
    }

    private int pickRandomAsset(List<Integer> assetIds) {
        int randomIndex = ThreadLocalRandom.current().nextInt(assetIds.size());
        return assetIds.get(randomIndex);
    }
}
