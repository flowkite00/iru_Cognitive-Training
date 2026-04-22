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
        int sequenceLength = resolveSequenceLength(level, reverseMode);
        int problemCount = resolveProblemCount(level, reverseMode);
        int timeLimit = resolveTimeLimitSeconds(level, reverseMode);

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
    }

    private List<Integer> generateRandomDigits(int length) {
        List<Integer> numberPad = new ArrayList<>(NUMBER_PAD);
        Collections.shuffle(numberPad);
        return new ArrayList<>(numberPad.subList(0, length));
    }

    private int resolveSequenceLength(int level, boolean reverseMode) {
        if (!reverseMode) {
            return switch (level) {
                case 1, 2 -> 3;
                case 3, 4 -> 4;
                case 5 -> 5;
                default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
            };
        }

        return switch (level) {
            case 1 -> 2;
            case 2, 3 -> 3;
            case 4, 5 -> 4;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveProblemCount(int level, boolean reverseMode) {
        if (!reverseMode) {
            return switch (level) {
                case 1 -> 6;
                case 2 -> 5;
                case 3, 4 -> 4;
                case 5 -> 3;
                default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
            };
        }

        return switch (level) {
            case 1 -> 5;
            case 2 -> 4;
            case 3, 4 -> 3;
            case 5 -> 2;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int resolveTimeLimitSeconds(int level, boolean reverseMode) {
        if (!reverseMode) {
            return switch (level) {
                case 1 -> 15;
                case 2 -> 18;
                case 3 -> 22;
                case 4 -> 25;
                case 5 -> 30;
                default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
            };
        }

        return switch (level) {
            case 1 -> 18;
            case 2 -> 25;
            case 3 -> 30;
            case 4 -> 35;
            case 5 -> 45;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }
}
