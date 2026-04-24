package com.ssafy.s201.lru.app.domain.game.digitspan;

import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameConfig;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanGameData;
import com.ssafy.s201.lru.app.domain.game.digitspan.DigitSpanProblem;
import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import org.springframework.stereotype.Service;

@Service
public class DigitSpanGameService implements GamePayloadGenerator<DigitSpanGameConfig> {

    private static final int TOTAL_SESSION_TIME = 180;
    private static final List<Integer> NUMBER_PAD = List.of(1, 2, 3, 4, 5, 6, 7, 8, 9);

    @Override
    public GameType supports() {
        return GameType.DIGIT_SPAN;
    }

    @Override
    public DigitSpanGameData generate(DigitSpanGameConfig config) {
        validate(config);

        int level = config.difficultyLevel();
        boolean reverseMode = config.reverseMode();
        int sequenceLength = config.sequenceLength();
        int problemCount = config.problemCount();
        int timeLimit = config.responseTimeMs() / 1000;

        List<DigitSpanProblem> problems = new ArrayList<>(problemCount);

        for (int order = 0; order < problemCount; order++) {
            List<Integer> digitSequence = generateRandomDigits(sequenceLength);
            List<Integer> answerSequence = new ArrayList<>(digitSequence);
            if (reverseMode) {
                Collections.reverse(answerSequence);
            }

            problems.add(new DigitSpanProblem(
                    order,
                    digitSequence,
                    answerSequence,
                    timeLimit
            ));
        }

        return new DigitSpanGameData(
                level,
                reverseMode,
                problemCount,
                TOTAL_SESSION_TIME,
                problems
        );
    }

    private void validate(DigitSpanGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.sequenceLength() <= 0 || config.sequenceLength() > NUMBER_PAD.size()) {
            throw new IllegalArgumentException("sequenceLength must be between 1 and 9");
        }
        if (config.responseTimeMs() <= 0) {
            throw new IllegalArgumentException("responseTimeMs must be positive");
        }
    }

    private List<Integer> generateRandomDigits(int length) {
        List<Integer> numberPad = new ArrayList<>(NUMBER_PAD);
        Collections.shuffle(numberPad);
        return new ArrayList<>(numberPad.subList(0, length));
    }
}
