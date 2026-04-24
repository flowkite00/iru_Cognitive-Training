package com.ssafy.s201.lru.app.domain.game.vocabulary;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameConfig;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyGameData;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularyProblem;
import com.ssafy.s201.lru.app.domain.game.vocabulary.VocabularySource;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class VocabularyGameService implements GamePayloadGenerator<VocabularyGameConfig> {

    private static final int CHOICE_COUNT = 4;
    private static final int TOTAL_SESSION_TIME = 180;

    @Override
    public GameType supports() {
        return GameType.VOCABULARY_COMPREHENSION;
    }

    @Override
    public VocabularyGameData generate(VocabularyGameConfig config) {
        validate(config);

        List<VocabularySource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<VocabularyProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            VocabularySource source = selectedSources.get(order);
            List<String> choices = createChoices(source);

            problems.add(new VocabularyProblem(
                    order,
                    source.wordId(),
                    source.contextSentence(),
                    source.targetWord(),
                    source.answerChoice(),
                    choices,
                    config.solvingTimeLimitSeconds(),
                    config.sttTimeLimitSeconds()
            ));
        }

        return new VocabularyGameData(
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                TOTAL_SESSION_TIME,
                problems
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
        if (config.sources() == null || config.sources().size() < config.problemCount()) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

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

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
