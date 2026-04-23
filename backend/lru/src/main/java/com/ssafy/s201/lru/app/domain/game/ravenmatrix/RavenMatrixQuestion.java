package com.ssafy.s201.lru.app.domain.game.ravenmatrix;

import java.util.List;

public record RavenMatrixQuestion(
        int questionId,
        String boardImageUrl,
        List<RavenMatrixOption> options
) {
}
