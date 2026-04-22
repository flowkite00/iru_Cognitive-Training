package com.ssafy.s201.lru.app.domain.game.hanoi;

import java.util.List;

public record HanoiGameData(
        int difficultyLevel,
        int diskCount,
        boolean reverseMode,
        int minMoves,
        int startPeg,
        int targetPeg,
        List<DiskInfo> disks,
        int timeLimitSeconds
) {
}
