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

    private final DigitSpanAudioService digitSpanAudioService;

    public DigitSpanGameService(DigitSpanAudioService digitSpanAudioService) {
        this.digitSpanAudioService = digitSpanAudioService;
    }

    @Override
    public GameType supports() {
        return GameType.DIGIT_SPAN;
    }

    @Override
    public DigitSpanGameData generate(DigitSpanGameConfig config) {
        validate(config);

        int level = config.difficultyLevel();
        List<DigitSpanProblem> questions = new ArrayList<>(
                config.forwardProblemCount() + config.backwardProblemCount()
        );

        int order = 0;
        for (int index = 0; index < config.forwardProblemCount(); index++) {
            questions.add(createProblem(order++, config.forwardSpan(), false));
        }
        for (int index = 0; index < config.backwardProblemCount(); index++) {
            questions.add(createProblem(order++, config.backwardSpan(), true));
        }

        return new DigitSpanGameData(
                config.sessionId(),
                level,
                TOTAL_SESSION_TIME,
                config.forwardProblemCount(),
                config.backwardProblemCount(),
                config.forwardSpan(),
                config.backwardSpan(),
                config.forwardResponseTimeMs(),
                config.backwardResponseTimeMs(),
                questions
        );
    }

    private void validate(DigitSpanGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 5) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 5");
        }
        if (config.forwardProblemCount() <= 0) {
            throw new IllegalArgumentException("forwardProblemCount must be positive");
        }
        if (config.backwardProblemCount() <= 0) {
            throw new IllegalArgumentException("backwardProblemCount must be positive");
        }
        if (config.forwardSpan() <= 0 || config.forwardSpan() > NUMBER_PAD.size()) {
            throw new IllegalArgumentException("forwardSpan must be between 1 and 9");
        }
        if (config.backwardSpan() <= 0 || config.backwardSpan() > NUMBER_PAD.size()) {
            throw new IllegalArgumentException("backwardSpan must be between 1 and 9");
        }
        if (config.forwardResponseTimeMs() <= 0) {
            throw new IllegalArgumentException("forwardResponseTimeMs must be positive");
        }
        if (config.backwardResponseTimeMs() <= 0) {
            throw new IllegalArgumentException("backwardResponseTimeMs must be positive");
        }
    }

    private DigitSpanProblem createProblem(int order, int sequenceLength, boolean reverseMode) {
        List<Integer> digitSequence = generateRandomDigits(sequenceLength);
        List<Integer> answerSequence = new ArrayList<>(digitSequence);
        if (reverseMode) {
            Collections.reverse(answerSequence);
        }

        return new DigitSpanProblem(
                order,
                reverseMode ? "backward" : "forward",
                digitSequence,
                answerSequence,
                digitSpanAudioService == null ? "" : digitSpanAudioService.getOrCreateAudioUrl(digitSequence)
        );
    }

    private List<Integer> generateRandomDigits(int length) {
        List<Integer> numberPad = new ArrayList<>(NUMBER_PAD);
        Collections.shuffle(numberPad);
        return new ArrayList<>(numberPad.subList(0, length));
    }
}
