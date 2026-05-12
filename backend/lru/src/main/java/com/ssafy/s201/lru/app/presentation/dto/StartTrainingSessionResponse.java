package com.ssafy.s201.lru.app.presentation.dto;

import java.util.List;

public record StartTrainingSessionResponse(
        String status,
        List<SelectedGame> games,
        Long trainingSessionId,
        Long childId,
        Long trainingAssignmentId
) {
    public StartTrainingSessionResponse(String status, List<SelectedGame> games) {
        this(status, games, null, null, null);
    }
}
