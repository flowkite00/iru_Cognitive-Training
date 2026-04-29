package com.ssafy.s201.lru.app.domain.game.shadow;

import java.util.List;

public record ShadowQuestion(
        Long questionId,
        String questionImageUrl,
        String angleImageUrl,
        List<ShadowOption> options
) {
}
