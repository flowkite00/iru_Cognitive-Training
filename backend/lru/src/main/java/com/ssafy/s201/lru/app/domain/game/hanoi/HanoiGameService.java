package com.ssafy.s201.lru.app.domain.game.hanoi;

import com.ssafy.s201.lru.app.domain.game.hanoi.DiskInfo;
import com.ssafy.s201.lru.app.application.port.GamePayloadGenerator;
import com.ssafy.s201.lru.app.domain.GameType;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameConfig;
import com.ssafy.s201.lru.app.domain.game.hanoi.HanoiGameData;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.concurrent.ThreadLocalRandom;
import org.springframework.stereotype.Service;

@Service
public class HanoiGameService implements GamePayloadGenerator<HanoiGameConfig> {

    private static final int PEG_COUNT = 3;
    private static final int TIME_LIMIT_SECONDS = 300;
    private static final List<String> DISK_COLORS = List.of(
            "#FF5733",
            "#33FF57",
            "#3357FF",
            "#F333FF",
            "#FF33A1",
            "#33FFF5"
    );

    @Override
    public GameType supports() {
        return GameType.HANOI;
    }

    @Override
    public HanoiGameData generate(HanoiGameConfig config) {
        validate(config);

        int level = config.difficultyLevel();
        int diskCount = resolveDiskCount(level);
        int minMoves = (int) Math.pow(2, diskCount) - 1;
        int startPeg = ThreadLocalRandom.current().nextInt(PEG_COUNT);
        int targetPeg = pickTargetPeg(startPeg);
        List<DiskInfo> disks = createDiskInfos(config.assetIds(), diskCount);

        return new HanoiGameData(
                level,
                diskCount,
                config.reverseMode(),
                minMoves,
                startPeg,
                targetPeg,
                disks,
                TIME_LIMIT_SECONDS
        );
    }

    private void validate(HanoiGameConfig config) {
        if (config == null) {
            throw new IllegalArgumentException("config must not be null");
        }
        if (config.difficultyLevel() < 1 || config.difficultyLevel() > 3) {
            throw new IllegalArgumentException("difficultyLevel must be between 1 and 3");
        }
        if (config.assetIds() == null || config.assetIds().isEmpty()) {
            throw new IllegalArgumentException("assetIds must not be empty");
        }

        long distinctAssetCount = config.assetIds().stream()
                .distinct()
                .count();
        if (distinctAssetCount < resolveDiskCount(config.difficultyLevel())) {
            throw new IllegalArgumentException("assetIds must contain at least diskCount distinct assets");
        }
    }

    private int resolveDiskCount(int level) {
        return switch (level) {
            case 1 -> 2;
            case 2 -> 3;
            case 3 -> 4;
            default -> throw new IllegalArgumentException("Unsupported difficultyLevel: " + level);
        };
    }

    private int pickTargetPeg(int startPeg) {
        int targetPeg;
        do {
            targetPeg = ThreadLocalRandom.current().nextInt(PEG_COUNT);
        } while (startPeg == targetPeg);
        return targetPeg;
    }

    private List<DiskInfo> createDiskInfos(List<Integer> assetIds, int diskCount) {
        List<Integer> selectedAssets = new ArrayList<>(assetIds.stream()
                .distinct()
                .toList());
        Collections.shuffle(selectedAssets);

        List<String> shuffledColors = new ArrayList<>(DISK_COLORS);
        Collections.shuffle(shuffledColors);

        List<DiskInfo> disks = new ArrayList<>(diskCount);
        for (int order = 0; order < diskCount; order++) {
            disks.add(new DiskInfo(
                    selectedAssets.get(order),
                    order + 1,
                    shuffledColors.get(order)
            ));
        }
        return disks;
    }
}
