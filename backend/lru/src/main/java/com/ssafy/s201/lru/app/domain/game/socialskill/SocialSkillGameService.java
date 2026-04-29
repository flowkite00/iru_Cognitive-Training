package com.ssafy.s201.lru.app.domain.game.socialskill;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.fasterxml.jackson.databind.JsonNode;
import com.ssafy.s201.lru.app.application.GameAssetUrlService;
import com.ssafy.s201.lru.app.infrastructure.repository.GameAssetRepository;
import com.ssafy.s201.lru.app.infrastructure.repository.SocialSkillProblemRepository;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import java.util.stream.Collectors;
import org.springframework.stereotype.Service;

@Service
public class SocialSkillGameService implements GamePayloadGenerator<SocialSkillGameConfig> {

    private static final int CHOICE_COUNT = 3;
    private static final int TOTAL_SESSION_TIME = 180;
    private static final Set<SocialChoiceType> REQUIRED_CHOICE_TYPES = EnumSet.allOf(SocialChoiceType.class);
    private final SocialSkillProblemRepository socialSkillProblemRepository;
    private final GameAssetRepository gameAssetRepository;
    private final GameAssetUrlService gameAssetUrlService;

    public SocialSkillGameService(
            SocialSkillProblemRepository socialSkillProblemRepository,
            GameAssetRepository gameAssetRepository,
            GameAssetUrlService gameAssetUrlService
    ) {
        this.socialSkillProblemRepository = socialSkillProblemRepository;
        this.gameAssetRepository = gameAssetRepository;
        this.gameAssetUrlService = gameAssetUrlService;
    }

    @Override
    public GameType supports() {
        return GameType.SOCIAL_SKILL;
    }

    @Override
    public SocialSkillGameData generate(SocialSkillGameConfig config) {
        validate(config);

        if (config.gameId() != null) {
            return generateFromDatabase(config);
        }

        return generateFromSources(config);
    }

    private SocialSkillGameData generateFromDatabase(SocialSkillGameConfig config) {
        List<SocialSkillProblemRepository.SocialSkillProblemRecord> selectedProblems =
                socialSkillProblemRepository.findRandomActiveProblems(
                        config.gameId(),
                        config.difficultyLevel(),
                        config.problemCount()
                );
        if (selectedProblems.size() < config.problemCount()) {
            throw new IllegalArgumentException("Not enough active social skill problems for the requested level");
        }

        Map<Long, List<SocialSkillProblemRepository.SocialSkillChoiceRecord>> choicesByProblemId =
                socialSkillProblemRepository.findChoicesByProblemIds(
                                selectedProblems.stream()
                                        .map(SocialSkillProblemRepository.SocialSkillProblemRecord::problemId)
                                        .toList()
                        ).stream()
                        .collect(Collectors.groupingBy(SocialSkillProblemRepository.SocialSkillChoiceRecord::problemId));
        Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> problemAssetsByRole =
                findProblemAssetsByRole(selectedProblems, List.of("source", "audio"));
        Map<Long, GameAssetRepository.ProblemAssetRecord> sourceAssetsByProblemId =
                problemAssetsByRole.getOrDefault("source", Map.of());
        Map<Long, GameAssetRepository.ProblemAssetRecord> audioAssetsByProblemId =
                problemAssetsByRole.getOrDefault("audio", Map.of());

        List<SocialSkillProblem> questions = new ArrayList<>(config.problemCount());
        for (int order = 0; order < selectedProblems.size(); order++) {
            SocialSkillProblemRepository.SocialSkillProblemRecord problem = selectedProblems.get(order);
            questions.add(toProblem(
                    problem,
                    choicesByProblemId.get(problem.problemId()),
                    sourceAssetsByProblemId.get(problem.problemId()),
                    audioAssetsByProblemId.get(problem.problemId())
            ));
        }

        return new SocialSkillGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                TOTAL_SESSION_TIME,
                config.timeLimitSeconds() * 1000,
                questions
        );
    }

    private SocialSkillGameData generateFromSources(SocialSkillGameConfig config) {
        List<SocialSkillSource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<SocialSkillProblem> questions = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            SocialSkillSource source = selectedSources.get(order);
            List<SocialChoice> choices = createChoices(source);

            questions.add(new SocialSkillProblem(
                    String.valueOf(source.scenarioId()),
                    source.contextImageUrl(),
                    source.audioUrl(),
                    source.characterASpeech(),
                    source.characterASpeech(),
                    choices
            ));
        }

        return new SocialSkillGameData(
                config.sessionId(),
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                TOTAL_SESSION_TIME,
                config.timeLimitSeconds() * 1000,
                questions
        );
    }

    private void validate(SocialSkillGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 4) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 4");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.timeLimitSeconds() <= 0) {
            throw new IllegalArgumentException("timeLimitSeconds must be positive");
        }
        if (config.gameId() == null && (config.sources() == null || config.sources().size() < config.problemCount())) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

        if (config.gameId() == null) {
            boolean hasInvalidSource = config.sources().stream().anyMatch(this::isInvalidSource);
            if (hasInvalidSource) {
                throw new IllegalArgumentException(
                        "each source must contain scenario data and exactly 3 choices with one answer"
                );
            }
        }
    }

    private boolean isInvalidSource(SocialSkillSource source) {
        if (source == null
                || source.scenarioId() == null
                || !hasText(source.contextImageUrl())
                || !hasText(source.audioUrl())
                || !hasText(source.characterASpeech())
                || source.choices() == null
                || source.choices().size() != CHOICE_COUNT) {
            return true;
        }

        long answerCount = source.choices().stream()
                .filter(SocialChoice::isAnswer)
                .count();
        if (answerCount != 1) {
            return true;
        }

        boolean hasInvalidChoice = source.choices().stream().anyMatch(choice ->
                choice == null
                        || !hasText(choice.optionText())
                        || choice.type() == null
        );
        if (hasInvalidChoice) {
            return true;
        }

        Set<SocialChoiceType> choiceTypes = EnumSet.noneOf(SocialChoiceType.class);
        source.choices().stream()
                .map(SocialChoice::type)
                .forEach(choiceTypes::add);

        return !choiceTypes.equals(REQUIRED_CHOICE_TYPES)
                || source.choices().stream()
                        .filter(SocialChoice::isAnswer)
                        .anyMatch(choice -> choice.type() != SocialChoiceType.CORRECT);
    }

    private List<SocialSkillSource> selectSources(
            List<SocialSkillSource> sources,
            int count
    ) {
        List<SocialSkillSource> shuffled = new ArrayList<>(sources);
        Collections.shuffle(shuffled);
        return shuffled.subList(0, count);
    }

    private List<SocialChoice> createChoices(SocialSkillSource source) {
        List<SocialChoice> choices = new ArrayList<>(source.choices());
        Collections.shuffle(choices, ThreadLocalRandom.current());
        List<SocialChoice> orderedChoices = new ArrayList<>(choices.size());
        for (int index = 0; index < choices.size(); index++) {
            SocialChoice choice = choices.get(index);
            orderedChoices.add(new SocialChoice(
                    choice.optionId(),
                    choice.optionText(),
                    index,
                    choice.type(),
                    choice.isAnswer()
            ));
        }
        return orderedChoices;
    }

    private SocialSkillProblem toProblem(
            SocialSkillProblemRepository.SocialSkillProblemRecord problem,
            List<SocialSkillProblemRepository.SocialSkillChoiceRecord> choiceRecords,
            GameAssetRepository.ProblemAssetRecord sourceAsset,
            GameAssetRepository.ProblemAssetRecord audioAsset
    ) {
        if (choiceRecords == null || choiceRecords.size() != CHOICE_COUNT) {
            throw new IllegalArgumentException("Social skill problem choices do not match the expected choice count");
        }

        List<SocialSkillProblemRepository.SocialSkillChoiceRecord> orderedChoices = new ArrayList<>(choiceRecords);
        if (problem.shuffleEnabled()) {
            Collections.shuffle(orderedChoices, ThreadLocalRandom.current());
        }

        List<SocialChoice> choices = new ArrayList<>(orderedChoices.size());
        int incorrectIndex = 0;
        for (int index = 0; index < orderedChoices.size(); index++) {
            SocialSkillProblemRepository.SocialSkillChoiceRecord choiceRecord = orderedChoices.get(index);
            SocialChoiceType type = readChoiceType(choiceRecord.choiceConfig(), choiceRecord.isCorrect(), incorrectIndex);
            if (!choiceRecord.isCorrect()) {
                incorrectIndex++;
            }
            choices.add(new SocialChoice(
                    choiceRecord.choiceId(),
                    choiceRecord.choiceText(),
                    index,
                    type,
                    choiceRecord.isCorrect()
            ));
        }

        return new SocialSkillProblem(
                String.valueOf(problem.problemId()),
                imageUrl(sourceAsset).orElseGet(() -> readText(
                        problem.contentConfig(),
                        "context_image_url",
                        "contextImageUrl",
                        "character_a_image_url",
                        "characterAImageUrl"
                )),
                assetUrl(audioAsset).orElseGet(() -> readText(problem.contentConfig(), "audio_url", "audioUrl")),
                readSituation(problem),
                readQuestion(problem),
                choices
        );
    }

    private Map<String, Map<Long, GameAssetRepository.ProblemAssetRecord>> findProblemAssetsByRole(
            List<SocialSkillProblemRepository.SocialSkillProblemRecord> problems,
            List<String> roles
    ) {
        return gameAssetRepository.findProblemAssets(
                        problems.stream()
                                .map(SocialSkillProblemRepository.SocialSkillProblemRecord::problemId)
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

    private Optional<String> imageUrl(GameAssetRepository.ProblemAssetRecord asset) {
        return assetUrl(asset);
    }

    private Optional<String> assetUrl(GameAssetRepository.ProblemAssetRecord asset) {
        if (asset == null) {
            return Optional.empty();
        }
        return Optional.of(gameAssetUrlService.getImageUrl(asset.bucketName(), asset.objectKey()));
    }

    private SocialChoiceType readChoiceType(JsonNode choiceConfig, boolean isCorrect, int incorrectIndex) {
        String rawType = readText(choiceConfig, "type", "choice_type", "choiceType");
        if (hasText(rawType)) {
            String normalized = rawType.trim().toUpperCase();
            if ("IRRELEVANT".equals(normalized)) {
                return SocialChoiceType.WEIRD;
            }
            if ("MOCKING".equals(normalized)) {
                return SocialChoiceType.HOSTILE;
            }
            try {
                return SocialChoiceType.valueOf(normalized);
            } catch (IllegalArgumentException ignored) {
                // fall through to tolerant defaults
            }
        }

        if (isCorrect) {
            return SocialChoiceType.CORRECT;
        }
        return incorrectIndex == 0 ? SocialChoiceType.WEIRD : SocialChoiceType.HOSTILE;
    }

    private String readQuestion(SocialSkillProblemRepository.SocialSkillProblemRecord problem) {
        if (hasText(problem.questionText())) {
            return problem.questionText();
        }

        String configuredQuestion = readText(
                problem.contentConfig(),
                "question",
                "question_text",
                "questionText",
                "character_a_script",
                "characterAScript",
                "character_a_speech",
                "characterASpeech"
        );
        if (hasText(configuredQuestion)) {
            return configuredQuestion;
        }
        if (hasText(problem.stemText())) {
            return problem.stemText();
        }
        return "";
    }

    private String readSituation(SocialSkillProblemRepository.SocialSkillProblemRecord problem) {
        return readText(
                problem.contentConfig(),
                "situation",
                "situation_text",
                "situationText"
        );
    }

    private String readText(JsonNode node, String... fieldNames) {
        if (node == null || node.isMissingNode() || node.isNull()) {
            return "";
        }
        for (String fieldName : fieldNames) {
            JsonNode value = node.path(fieldName);
            if (value.isTextual() && hasText(value.asText())) {
                return value.asText();
            }
        }
        return "";
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
