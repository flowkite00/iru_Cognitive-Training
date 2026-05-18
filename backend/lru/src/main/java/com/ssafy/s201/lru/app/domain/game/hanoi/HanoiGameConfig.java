package com.ssafy.s201.lru.app.domain.game.hanoi;

public record HanoiGameConfig(
        Long sessionId,
        int difficultyLevel,
        int diskCount,
        int minMoves,
        int timeLimitMs
) {
}
