package com.ssafy.s201.lru.app.domain.game.nback;

import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameConfig;
import com.ssafy.s201.lru.app.domain.game.nback.NBackGameData;
import com.ssafy.s201.lru.app.domain.game.nback.NBackProblem;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class NBackGameService implements GamePayloadGenerator<NBackGameConfig> {

    private static final String TEMP_ASSET_URL = "https://picsum.photos/id/237/200/300";

    @Override
    public GameType supports() {
        return GameType.N_BACK;
    }

    @Override
    public NBackGameData generate(NBackGameConfig config) {
        validate(config);

        int clickRate = ThreadLocalRandom.current().nextInt(config.clickRateMin(), config.clickRateMax() + 1);
        int problemCount = config.problemCount();
        int[] backLevels = createBackLevels(config.backLevelMin(), config.backLevelMax(), problemCount);

        List<Integer> targetCandidates = collectTargetCandidates(backLevels);
        int requestedTargetCount = Math.round(problemCount * (clickRate / 100.0f));
        int targetCount = Math.min(requestedTargetCount, targetCandidates.size());
        Set<Integer> targetIndexes = chooseTargetIndexes(targetCandidates, targetCount);

        List<Integer> assets = createAssetSequence(config.assetIds(), backLevels, targetIndexes);
        List<NBackProblem> problems = new ArrayList<>(problemCount);

        for (int index = 0; index < problemCount; index++) {
            problems.add(new NBackProblem(
                    backLevels[index],
                    assets.get(index),
                    config.assetIds().indexOf(assets.get(index)),
                    targetIndexes.contains(index)
            ));
        }

        return new NBackGameData(
                config.sessionId(),
                config.difficultyLevel(),
                problemCount,
                clickRate,
                config.answerTimeMs(),
                createAssetList(config.assetIds().size()),
                problems
        );
    }

    private void validate(NBackGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.assetIds() == null || config.assetIds().size() < 2) {
            throw new IllegalArgumentException("assetIds must contain at least two assets");
        }
        if (config.problemCount() <= 0) {
            throw new IllegalArgumentException("problemCount must be positive");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 3) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 3");
        }
        if (config.answerTimeMs() <= 0) {
            throw new IllegalArgumentException("answerTimeMs must be positive");
        }
        if (config.clickRateMin() < 0 || config.clickRateMax() > 100 || config.clickRateMin() > config.clickRateMax()) {
            throw new IllegalArgumentException("clickRate range is invalid");
        }
        if (config.backLevelMin() <= 0 || config.backLevelMin() > config.backLevelMax()) {
            throw new IllegalArgumentException("backLevel range is invalid");
        }
    }

    private int[] createBackLevels(int backLevelMin, int backLevelMax, int problemCount) {
        int[] backLevels = new int[problemCount];

        for (int index = 0; index < problemCount; index++) {
            backLevels[index] = ThreadLocalRandom.current().nextInt(backLevelMin, backLevelMax + 1);
        }

        return backLevels;
    }

    private List<Integer> collectTargetCandidates(int[] backLevels) {
        List<Integer> candidates = new ArrayList<>();
        for (int index = 0; index < backLevels.length; index++) {
            if (index >= backLevels[index]) {
                candidates.add(index);
            }
        }
        return candidates;
    }

    private Set<Integer> chooseTargetIndexes(List<Integer> candidates, int targetCount) {
        List<Integer> shuffled = new ArrayList<>(candidates);
        Collections.shuffle(shuffled);
        return new HashSet<>(shuffled.subList(0, targetCount));
    }

    private List<Integer> createAssetSequence(
            List<Integer> assetIds,
            int[] backLevels,
            Set<Integer> targetIndexes
    ) {
        List<Integer> sequence = new ArrayList<>(backLevels.length);

        for (int index = 0; index < backLevels.length; index++) {
            int backLevel = backLevels[index];

            if (targetIndexes.contains(index)) {
                sequence.add(sequence.get(index - backLevel));
                continue;
            }

            Integer excludedAsset = index >= backLevel ? sequence.get(index - backLevel) : null;
            sequence.add(pickRandomAsset(assetIds, excludedAsset));
        }

        return sequence;
    }

    private Integer pickRandomAsset(List<Integer> assetIds, Integer excludedAsset) {
        List<Integer> candidates = assetIds.stream()
                .filter(assetId -> !assetId.equals(excludedAsset))
                .toList();

        List<Integer> source = candidates.isEmpty() ? assetIds : candidates;
        int randomIndex = ThreadLocalRandom.current().nextInt(source.size());
        return source.get(randomIndex);
    }

    private List<String> createAssetList(int assetCount) {
        List<String> assetList = new ArrayList<>(assetCount);
        for (int index = 0; index < assetCount; index++) {
            assetList.add(TEMP_ASSET_URL);
        }
        return assetList;
    }
}
