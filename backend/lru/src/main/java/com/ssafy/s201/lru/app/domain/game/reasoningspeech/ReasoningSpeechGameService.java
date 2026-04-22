package com.ssafy.s201.lru.app.domain.game.reasoningspeech;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameConfig;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechGameData;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechProblem;
import com.ssafy.s201.lru.app.domain.game.reasoningspeech.ReasoningSpeechSource;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class ReasoningSpeechGameService implements GamePayloadGenerator<ReasoningSpeechGameConfig> {
    private static final int CHOICE_COUNT = 4;

    @Override
    public GameType supports() {
        return GameType.REASONING_SPEECH;
    }

    @Override
    public ReasoningSpeechGameData generate(ReasoningSpeechGameConfig config) {
        validate(config);

        List<ReasoningSpeechSource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<ReasoningSpeechProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            ReasoningSpeechSource source = selectedSources.get(order);
            List<String> choiceSentences = createChoices(config.sources(), source.answerSentence());

            problems.add(new ReasoningSpeechProblem(
                    order,
                    source.questionSentence(),
                    source.answerSentence(),
                    choiceSentences
            ));
        }

        return new ReasoningSpeechGameData(
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                config.answerTimeMs(),
                problems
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
        if (config.sources() == null || config.sources().size() < config.problemCount()) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

        long distinctAnswers = config.sources().stream()
                .map(ReasoningSpeechSource::answerSentence)
                .filter(this::hasText)
                .distinct()
                .count();
        if (distinctAnswers < CHOICE_COUNT) {
            throw new IllegalArgumentException("sources must contain at least 4 distinct answer sentences");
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
            String answerSentence
    ) {
        List<String> distractors = new ArrayList<>(sources.stream()
                .map(ReasoningSpeechSource::answerSentence)
                .filter(this::hasText)
                .filter(candidate -> !candidate.equals(answerSentence))
                .distinct()
                .toList());
        Collections.shuffle(distractors);

        List<String> choices = new ArrayList<>(CHOICE_COUNT);
        choices.add(answerSentence);
        choices.addAll(distractors.subList(0, CHOICE_COUNT - 1));
        Collections.shuffle(choices, ThreadLocalRandom.current());
        return choices;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
