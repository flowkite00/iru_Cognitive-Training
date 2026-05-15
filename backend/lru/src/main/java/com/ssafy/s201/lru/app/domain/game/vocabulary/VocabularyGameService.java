package com.ssafy.s201.lru.app.domain.game.vocabulary;

import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.infrastructure.repository.GameAssetRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.VocabularyProblemRepository;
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
public class VocabularyGameService implements GamePayloadGenerator<VocabularyGameConfig> {

    private static final int CHOICE_COUNT = 4;
    private static final int TOTAL_SESSION_TIME = 180;
    private static final String DEFAULT_QUESTION = "문장을 읽고 밑줄 친 단어의 뜻을 골라보세요.";
    private final VocabularyProblemRepository vocabularyProblemRepository;
    private final GameAssetRepository gameAssetRepository;
    private final GameAssetUrlService gameAssetUrlService;

    public VocabularyGameService() {
        this.vocabularyProblemRepository = null;
        this.gameAssetRepository = null;
        this.gameAssetUrlService = null;
    }

    @Autowired
    public VocabularyGameService(
            VocabularyProblemRepository vocabularyProblemRepository,
            GameAssetRepository gameAssetRepository,
            GameAssetUrlService gameAssetUrlService
    ) {
        this.vocabularyProblemRepository = vocabularyProblemRepository;
        this.gameAssetRepository = gameAssetRepository;
        this.gameAssetUrlService = gameAssetUrlService;
    }

    @Override
    public GameType supports() {
        return GameType.VOCABULARY_COMPREHENSION;
    }

    @Override
    public VocabularyGameData generate(VocabularyGameConfig config) {
        validate(config);

        if (config.gameId() != null && vocabularyProblemRepository != null) {
            return generateFromDatabase(config);
        }

        return generateFromSources(config);
    }

    private VocabularyGameData generateFromDatabase(VocabularyGameConfig config) {
        List<VocabularyProblemRepository.VocabularyProblemRecord> selectedProblems =
                vocabularyProblemRepository.findRandomActiveProblems(
                        config.gameId(),
                        config.difficultyLevel(),
                        config.problemCount()
                );
        if (selectedProblems.size() < config.problemCount()) {
            throw new IllegalArgumentException("Not enough active vocabulary problems for the requested level");
        }

        Map<Long, List<VocabularyProblemRepository.VocabularyChoiceRecord>> choicesByProblemId =
                vocabularyProblemRepository.findChoicesByProblemIds(
                                selectedProblems.stream()
                                        .map(VocabularyProblemRepository.VocabularyProblemRecord::problemId)
                                        .toList()
                        ).stream()
                        .collect(Collectors.groupingBy(VocabularyProblemRepository.VocabularyChoiceRecord::problemId));
        Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> problemAssetsByRole =
                findProblemAssetsByRole(selectedProblems, List.of("source", "audio"));
        Map<Long, GameAssetRepository.ProblemAssetRecord> sourceAssetsByProblemId =
                problemAssetsByRole.getOrDefault("source", Map.of());
        Map<Long, GameAssetRepository.ProblemAssetRecord> audioAssetsByProblemId =
                problemAssetsByRole.getOrDefault("audio", Map.of());
        int choiceCount = readDatabaseChoiceCount(selectedProblems, choicesByProblemId);

        List<VocabularyProblem> questions = new ArrayList<>(config.problemCount());
        for (int order = 0; order < selectedProblems.size(); order++) {
            VocabularyProblemRepository.VocabularyProblemRecord problem = selectedProblems.get(order);
            questions.add(toProblem(
                    problem,
                    choicesByProblemId.get(problem.problemId()),
                    sourceAssetsByProblemId.get(problem.problemId()),
                    audioAssetsByProblemId.get(problem.problemId())
            ));
        }

        return new VocabularyGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                choiceCount,
                TOTAL_SESSION_TIME,
                config.solvingTimeLimitSeconds() * 1000,
                config.sttTimeLimitSeconds() * 1000,
                questions
        );
    }

    private VocabularyGameData generateFromSources(VocabularyGameConfig config) {
        List<VocabularySource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<VocabularyProblem> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            VocabularySource source = selectedSources.get(order);
            List<String> choiceTexts = createChoices(source);
            List<VocabularyOption> options = toFallbackOptions(choiceTexts, source.answerChoice());

            questions.add(new VocabularyProblem(
                    String.valueOf(source.wordId()),
                    "",
                    "",
                    DEFAULT_QUESTION,
                    source.contextSentence(),
                    source.targetWord(),
                    options
            ));
        }

        return new VocabularyGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                TOTAL_SESSION_TIME,
                config.solvingTimeLimitSeconds() * 1000,
                config.sttTimeLimitSeconds() * 1000,
                questions
        );
    }

    private void validate(VocabularyGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 3) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 3");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.solvingTimeLimitSeconds() <= 0) {
            throw new IllegalArgumentException("solvingTimeLimitSeconds must be positive");
        }
        if (config.sttTimeLimitSeconds() <= 0) {
            throw new IllegalArgumentException("sttTimeLimitSeconds must be positive");
        }
        if (config.gameId() == null && (config.sources() == null || config.sources().size() < config.problemCount())) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

        if (config.gameId() == null) {
            boolean hasInvalidSource = config.sources().stream().anyMatch(source ->
                    source == null
                            || source.wordId() == null
                            || !hasText(source.contextSentence())
                            || !hasText(source.targetWord())
                            || !hasText(source.answerChoice())
                            || source.distractorChoices() == null
                            || source.distractorChoices().stream()
                                    .filter(this::hasText)
                                    .filter(choice -> !choice.equals(source.answerChoice()))
                                    .distinct()
                                    .count() < CHOICE_COUNT - 1
            );
            if (hasInvalidSource) {
                throw new IllegalArgumentException(
                        "each source must contain wordId, sentences, answerChoice, and at least 3 distinct distractors"
                );
            }
        }
    }

    private List<VocabularySource> selectSources(
            List<VocabularySource> sources,
            int count
    ) {
        List<VocabularySource> shuffled = new ArrayList<>(sources);
        Collections.shuffle(shuffled);
        return shuffled.subList(0, count);
    }

    private List<String> createChoices(VocabularySource source) {
        List<String> distractors = new ArrayList<>(source.distractorChoices().stream()
                .filter(this::hasText)
                .filter(choice -> !choice.equals(source.answerChoice()))
                .distinct()
                .toList());
        Collections.shuffle(distractors);

        List<String> choices = new ArrayList<>(CHOICE_COUNT);
        choices.add(source.answerChoice());
        choices.addAll(distractors.subList(0, CHOICE_COUNT - 1));
        Collections.shuffle(choices, ThreadLocalRandom.current());
        return choices;
    }

    private VocabularyProblem toProblem(
            VocabularyProblemRepository.VocabularyProblemRecord problem,
            List<VocabularyProblemRepository.VocabularyChoiceRecord> choiceRecords,
            GameAssetRepository.ProblemAssetRecord sourceAsset,
            GameAssetRepository.ProblemAssetRecord audioAsset
    ) {
        if (choiceRecords == null || choiceRecords.size() < 2) {
            throw new IllegalArgumentException("Vocabulary problem choices do not match the expected choice count");
        }

        List<VocabularyProblemRepository.VocabularyChoiceRecord> orderedChoices = new ArrayList<>(choiceRecords);
        if (problem.shuffleEnabled()) {
            Collections.shuffle(orderedChoices, ThreadLocalRandom.current());
        }

        List<VocabularyOption> options = new ArrayList<>(orderedChoices.size());
        boolean hasAnswer = false;
        for (int index = 0; index < orderedChoices.size(); index++) {
            VocabularyProblemRepository.VocabularyChoiceRecord choice = orderedChoices.get(index);
            options.add(new VocabularyOption(
                    choice.choiceId(),
                    choice.choiceText(),
                    index,
                    choice.isCorrect()
            ));
            if (choice.isCorrect()) {
                hasAnswer = true;
            }
        }
        if (!hasAnswer) {
            throw new IllegalArgumentException("Vocabulary problem does not have a correct choice");
        }

        return new VocabularyProblem(
                String.valueOf(problem.problemId()),
                assetUrl(sourceAsset).orElse(""),
                assetUrl(audioAsset).orElse(""),
                readQuestion(problem),
                problem.stemText(),
                readTargetWord(problem),
                options
        );
    }

    private String readQuestion(VocabularyProblemRepository.VocabularyProblemRecord problem) {
        if (hasText(problem.questionText())) {
            return problem.questionText();
        }
        return DEFAULT_QUESTION;
    }

    private int readDatabaseChoiceCount(
            List<VocabularyProblemRepository.VocabularyProblemRecord> selectedProblems,
            Map<Long, List<VocabularyProblemRepository.VocabularyChoiceRecord>> choicesByProblemId
    ) {
        Integer choiceCount = null;
        for (VocabularyProblemRepository.VocabularyProblemRecord problem : selectedProblems) {
            List<VocabularyProblemRepository.VocabularyChoiceRecord> choiceRecords =
                    choicesByProblemId.get(problem.problemId());
            if (choiceRecords == null || choiceRecords.size() < 2) {
                throw new IllegalArgumentException("Vocabulary problem choices do not match the expected choice count");
            }
            if (choiceCount == null) {
                choiceCount = choiceRecords.size();
                continue;
            }
            if (choiceCount != choiceRecords.size()) {
                throw new IllegalArgumentException("Vocabulary problem choices do not have a consistent choice count");
            }
        }
        return choiceCount == null ? CHOICE_COUNT : choiceCount;
    }

    private Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> findProblemAssetsByRole(
            List<VocabularyProblemRepository.VocabularyProblemRecord> problems,
            List<String> roles
    ) {
        if (gameAssetRepository == null) {
            return Map.of();
        }
        return gameAssetRepository.findProblemAssets(
                        problems.stream()
                                .map(VocabularyProblemRepository.VocabularyProblemRecord::problemId)
                                .toList(),
                        roles
                ).stream()
                .collect(Collectors.groupingBy(
                        GameAssetRepository.ProblemAssetRecord::assetRole,
                        Collectors.toMap(
                                GameAssetRepository.ProblemAssetRecord::problemId,
                                asset -> asset,
                                (left, right) -> left
                        )
                ));
    }

    private Optional<String> assetUrl(GameAssetRepository.ProblemAssetRecord asset) {
        if (asset == null || gameAssetUrlService == null) {
            return Optional.empty();
        }
        return Optional.of(gameAssetUrlService.getImageUrl(asset.bucketName(), asset.objectKey()));
    }

    private List<VocabularyOption> toFallbackOptions(
            List<String> choiceTexts,
            String answerChoice
    ) {
        List<VocabularyOption> options = new ArrayList<>(choiceTexts.size());
        for (int index = 0; index < choiceTexts.size(); index++) {
            String choiceText = choiceTexts.get(index);
            options.add(new VocabularyOption(
                    choiceText,
                    index,
                    choiceText.equals(answerChoice)
            ));
        }
        return options;
    }

    private String readTargetWord(VocabularyProblemRepository.VocabularyProblemRecord problem) {
        String[] candidateFields = {"target_word", "targetWord"};
        for (String field : candidateFields) {
            String value = problem.contentConfig().path(field).asText("");
            if (hasText(value)) {
                return value;
            }
        }
        throw new IllegalArgumentException("Vocabulary problem is missing target_word in content_config");
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
