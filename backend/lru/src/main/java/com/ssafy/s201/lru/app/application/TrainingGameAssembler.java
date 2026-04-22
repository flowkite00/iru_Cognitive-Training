package com.ssafy.s201.lru.app.application;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.presentation.dto.SelectedGame;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import org.springframework.stereotype.Service;

@Service
public class TrainingGameAssembler {

    private final Map<com.ssafy.s201.lru.app.domain.GameType, GamePayloadGenerator<?>> generators;

    public TrainingGameAssembler(List<GamePayloadGenerator<?>> generators) {
        this.generators = generators.stream()
                .collect(java.util.stream.Collectors.toMap(GamePayloadGenerator::supports, Function.identity()));
    }

    public List<SelectedGame> assemble(List<GameConfigSpec<?>> selectedGames) {
        return selectedGames.stream()
                .map(this::generateGame)
                .toList();
    }

    private SelectedGame generateGame(GameConfigSpec<?> spec) {
        GamePayloadGenerator<?> generator = generators.get(spec.gameType());
        if (generator == null) {
            throw new IllegalArgumentException("Unsupported game type: " + spec.gameType());
        }

        Object payload = generatePayload(generator, spec.config());
        return new SelectedGame(spec.gameId(), spec.gameType(), payload);
    }

    @SuppressWarnings("unchecked")
    private <T> Object generatePayload(GamePayloadGenerator<?> generator, Object config) {
        return ((GamePayloadGenerator<T>) generator).generate((T) config);
    }

    public record GameConfigSpec<T>(
            Long gameId,
            com.ssafy.s201.lru.app.domain.GameType gameType,
            T config
    ) {
    }
}
