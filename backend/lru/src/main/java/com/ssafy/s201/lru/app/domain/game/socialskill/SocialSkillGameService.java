package com.ssafy.s201.lru.app.domain.game.socialskill;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoice;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialChoiceType;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameConfig;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillGameData;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillProblem;
import com.ssafy.s201.lru.app.domain.game.socialskill.SocialSkillSource;
import java.util.ArrayList;
import java.util.Collections;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class SocialSkillGameService implements GamePayloadGenerator<SocialSkillGameConfig> {

    private static final int CHOICE_COUNT = 3;
    private static final int TOTAL_SESSION_TIME = 180;
    private static final Set<SocialChoiceType> REQUIRED_CHOICE_TYPES = EnumSet.allOf(SocialChoiceType.class);

    @Override
    public GameType supports() {
        return GameType.SOCIAL_SKILL;
    }

    @Override
    public SocialSkillGameData generate(SocialSkillGameConfig config) {
        validate(config);

        List<SocialSkillSource> selectedSources = selectSources(config.sources(), config.problemCount());
        List<SocialSkillProblem> problems = new ArrayList<>(config.problemCount());

        for (int order = 0; order < selectedSources.size(); order++) {
            SocialSkillSource source = selectedSources.get(order);
            List<SocialChoice> choices = createChoices(source);

            problems.add(new SocialSkillProblem(
                    order,
                    source.scenarioId(),
                    source.contextImageUrl(),
                    source.audioUrl(),
                    source.characterASpeech(),
                    choices,
                    config.timeLimitSeconds()
            ));
        }

        return new SocialSkillGameData(
                config.difficultyLevel(),
                config.problemCount(),
                CHOICE_COUNT,
                TOTAL_SESSION_TIME,
                problems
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
        if (config.sources() == null || config.sources().size() < config.problemCount()) {
            throw new IllegalArgumentException("sources must contain at least problemCount problems");
        }

        boolean hasInvalidSource = config.sources().stream().anyMatch(this::isInvalidSource);
        if (hasInvalidSource) {
            throw new IllegalArgumentException(
                    "each source must contain scenario data and exactly 3 choices with one answer"
            );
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
                .filter(SocialChoice::answer)
                .count();
        if (answerCount != 1) {
            return true;
        }

        boolean hasInvalidChoice = source.choices().stream().anyMatch(choice ->
                choice == null
                        || !hasText(choice.content())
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
                        .filter(SocialChoice::answer)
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
        return choices;
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
