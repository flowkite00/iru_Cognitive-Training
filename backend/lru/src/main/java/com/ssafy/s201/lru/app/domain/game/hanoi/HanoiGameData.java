package com.ssafy.s201.lru.app.domain.game.hanoi;

import java.util.List;

public record HanoiGameData(
        Long sessionId,
        int difficultyLevel,
        int diskCount,
        boolean reverseMode,
        int minMoves,
        int timeLimitMs,
        int startPeg,
        int targetPeg,
        List<DiskInfo> disks
) {
}
