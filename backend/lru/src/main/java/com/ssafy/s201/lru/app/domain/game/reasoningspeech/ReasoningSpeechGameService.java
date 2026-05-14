package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.fasterxml.jackson.databind.JsonNode;
import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import com.ssafy.s201.lru.app.infrastructure.repository.GameAssetRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.ReasoningSpeechProblemRepository;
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
public class ReasoningSpeechGameService implements GamePayloadGenerator<ReasoningSpeechGameConfig> {

    private final ReasoningSpeechProblemRepository reasoningSpeechProblemRepository;
    private final GameAssetRepository gameAssetRepository;
    private final GameAssetUrlService gameAssetUrlService;

    public ReasoningSpeechGameService() {
        this.reasoningSpeechProblemRepository = null;
        this.gameAssetRepository = null;
        this.gameAssetUrlService = null;
    }

    @Autowired
    public ReasoningSpeechGameService(
            ReasoningSpeechProblemRepository reasoningSpeechProblemRepository,
            GameAssetRepository gameAssetRepository,
            GameAssetUrlService gameAssetUrlService
    ) {
        this.reasoningSpeechProblemRepository = reasoningSpeechProblemRepository;
        this.gameAssetRepository = gameAssetRepository;
        this.gameAssetUrlService = gameAssetUrlService;
    }

    @Override
    public GameType supports() {
        return GameType.REASONING_SPEECH;
    }

    @Override
    public ReasoningSpeechGameData generate(ReasoningSpeechGameConfig config) {
        validate(config);

        if (config.gameId() != null && reasoningSpeechProblemRepository != null) {
            return generateFromDatabase(config);
        }

        return generateFromSources(config);
    }

    private ReasoningSpeechGameData generateFromDatabase(ReasoningSpeechGameConfig config) {
        List<ReasoningSpeechProblemRepository.ReasoningSpeechProblemRecord> problems =
                reasoningSpeechProblemRepository.findRandomActiveProblems(
                        config.gameId(),
                        config.difficultyLevel(),
                        config.problemCount()
                );
        if (problems.size() < config.problemCount()) {
            throw new IllegalArgumentException("Not enough active reasoning speech problems for the requested level");
        }

        Map<Long, List<ReasoningSpeechProblemRepository.ReasoningSpeechChoiceRecord>> choicesByProblemId =
                reasoningSpeechProblemRepository.findChoicesByProblemIds(
                                problems.stream()
                                        .map(ReasoningSpeechProblemRepository.ReasoningSpeechProblemRecord::problemId)
                                        .toList()
                        ).stream()
                        .collect(Collectors.groupingBy(ReasoningSpeechProblemRepository.ReasoningSpeechChoiceRecord::problemId));
        Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> problemAssetsByRole =
                findProblemAssetsByRole(problems, List.of("source", "audio"));
        Map<Long, GameAssetRepository.ProblemAssetRecord> sourceAssetsByProblemId =
                problemAssetsByRole.getOrDefault("source", Map.of());
        Map<Long, GameAssetRepository.ProblemAssetRecord> audioAssetsByProblemId =
                problemAssetsByRole.getOrDefault("audio", Map.of());

        List<ReasoningSpeechQuestion> questions = problems.stream()
                .map(problem -> toQuestion(
                        problem,
                        choicesByProblemId.get(problem.problemId()),
                        sourceAssetsByProblemId.get(problem.problemId()),
                        audioAssetsByProblemId.get(problem.problemId())
                ))
                .toList();

        return new ReasoningSpeechGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                config.answerTimeMs(),
                questions
        );
    }

    private ReasoningSpeechGameData generateFromSources(ReasoningSpeechGameConfig config) {
        List<ReasoningSpeechSource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<ReasoningSpeechQuestion> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            ReasoningSpeechSource source = selectedSources.get(order);
            List<String> choiceSentences = createChoices(config.sources(), source.answerSentence(), config.choiceCount());
            List<ReasoningSpeechOption> options = toFallbackOptions(choiceSentences, source.answerSentence());

            questions.add(new ReasoningSpeechQuestion(
                    String.valueOf(order),
                    "",
                    "",
                    "",
                    source.questionSentence(),
                    options
            ));
        }

        return new ReasoningSpeechGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                config.answerTimeMs(),
                questions
        );
    }

    private void validate(ReasoningSpeechGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 3) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 3");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.answerTimeMs() <= 0) {
            throw new IllegalArgumentException("answerTimeMs must be positive");
        }
        if (config.choiceCount() <= 1) {
            throw new IllegalArgumentException("choiceCount must be greater than 1");
        }
        if (config.gameId() == null && (config.sources() == null || config.sources().size() < config.problemCount())) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

        if (config.gameId() == null) {
            long distinctAnswers = config.sources().stream()
                    .map(ReasoningSpeechSource::answerSentence)
                    .filter(this::hasText)
                    .distinct()
                    .count();
            if (distinctAnswers < config.choiceCount()) {
                throw new IllegalArgumentException("sources must contain at least choiceCount distinct answer sentences");
            }

            boolean hasInvalidSource = config.sources().stream().anyMatch(source ->
                    source == null
                            || !hasText(source.questionSentence())
                            || !hasText(source.answerSentence())
            );
            if (hasInvalidSource) {
                throw new IllegalArgumentException("each source must contain non-empty questionSentence and answerSentence");
            }
        }
    }

    private List<ReasoningSpeechSource> selectSources(
            List<ReasoningSpeechSource> sources,
            int count
    ) {
        List<ReasoningSpeechSource> shuffled = new ArrayList<>(sources);
        Collections.shuffle(shuffled);
        return shuffled.subList(0, count);
    }

    private List<String> createChoices(
            List<ReasoningSpeechSource> sources,
            String answerSentence,
            int choiceCount
    ) {
        List<String> distractors = new ArrayList<>(sources.stream()
                .map(ReasoningSpeechSource::answerSentence)
                .filter(this::hasText)
                .filter(candidate -> !candidate.equals(answerSentence))
                .distinct()
                .toList());
        Collections.shuffle(distractors);

        List<String> choices = new ArrayList<>(choiceCount);
        choices.add(answerSentence);
        choices.addAll(distractors.subList(0, choiceCount - 1));
        Collections.shuffle(choices, ThreadLocalRandom.current());
        return choices;
    }

    private ReasoningSpeechQuestion toQuestion(
            ReasoningSpeechProblemRepository.ReasoningSpeechProblemRecord problem,
            List<ReasoningSpeechProblemRepository.ReasoningSpeechChoiceRecord> choiceRecords,
            GameAssetRepository.ProblemAssetRecord sourceAsset,
            GameAssetRepository.ProblemAssetRecord audioAsset
    ) {
        if (choiceRecords == null || choiceRecords.size() < 2) {
            throw new IllegalArgumentException("Reasoning speech problem choices do not match the expected choice count");
        }

        List<ReasoningSpeechProblemRepository.ReasoningSpeechChoiceRecord> orderedChoices = new ArrayList<>(choiceRecords);
        if (problem.shuffleEnabled()) {
            Collections.shuffle(orderedChoices);
        }

        List<ReasoningSpeechOption> options = new ArrayList<>(orderedChoices.size());
        for (int index = 0; index < orderedChoices.size(); index++) {
            ReasoningSpeechProblemRepository.ReasoningSpeechChoiceRecord choice = orderedChoices.get(index);
            options.add(new ReasoningSpeechOption(
                    choice.choiceId(),
                    choice.choiceText(),
                    index,
                    choice.isCorrect()
            ));
        }
        if (options.stream().noneMatch(ReasoningSpeechOption::isAnswer)) {
            throw new IllegalArgumentException("Reasoning speech problem does not have a correct choice");
        }

        return new ReasoningSpeechQuestion(
                String.valueOf(problem.problemId()),
                assetUrl(sourceAsset).orElse(""),
                assetUrl(audioAsset).orElse(""),
                readStoryText(problem.contentConfig()),
                problem.questionText(),
                options
        );
    }

    private Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> findProblemAssetsByRole(
            List<ReasoningSpeechProblemRepository.ReasoningSpeechProblemRecord> problems,
            List<String> roles
    ) {
        if (gameAssetRepository == null) {
            return Map.of();
        }
        return gameAssetRepository.findProblemAssets(
                        problems.stream()
                                .map(ReasoningSpeechProblemRepository.ReasoningSpeechProblemRecord::problemId)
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

    private String readStoryText(JsonNode contentConfig) {
        if (contentConfig == null || contentConfig.isMissingNode() || contentConfig.isNull()) {
            return "";
        }

        String[] candidateFields = {"story_text", "storyText", "story"};
        for (String field : candidateFields) {
            JsonNode node = contentConfig.path(field);
            if (node.isTextual() && hasText(node.asText())) {
                return node.asText();
            }
        }

        return "";
    }

    private List<ReasoningSpeechOption> toFallbackOptions(
            List<String> choiceSentences,
            String answerSentence
    ) {
        List<ReasoningSpeechOption> options = new ArrayList<>(choiceSentences.size());
        for (int index = 0; index < choiceSentences.size(); index++) {
            options.add(new ReasoningSpeechOption(
                    (long) index,
                    choiceSentences.get(index),
                    index,
                    choiceSentences.get(index).equals(answerSentence)
            ));
        }
        return options;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
