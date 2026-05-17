package com.ssafy.s201.lru.app.domain.game.hanoi;

public record HanoiGameData(
        Long sessionId,
        int difficultyLevel,
        int diskCount,
        int minMoves,
        int timeLimitMs,
        int startPeg,
        int targetPeg
) {
}
