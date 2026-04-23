package com.ssafy.s201.lru.app.domain.game.ravenpuzzle;

import java.util.List;

public record RavenPuzzleQuestion(
        int questionId,
        String boardImageUrl,
        List<RavenPuzzleOption> options
) {
}
