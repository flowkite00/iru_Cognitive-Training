package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.ChildGameProfileRepository;
import com.ssafy.s201.lru.counselor.infrastructure.ChildGameProfileRepository.ChildGameProfileRow;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorTrainingAssignmentRepository;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class ChildGameProfileService {

    private final ChildGameProfileRepository repository;
    private final CounselorTrainingAssignmentRepository trainingAssignmentRepository;

    public ChildGameProfileService(
            ChildGameProfileRepository repository,
            CounselorTrainingAssignmentRepository trainingAssignmentRepository
    ) {
        this.repository = repository;
        this.trainingAssignmentRepository = trainingAssignmentRepository;
    }

    @Transactional
    public ChildGameProfileRow upsertDifficultyProfile(
            Long childId,
            Long domainId,
            Long gameId,
            Integer difficultyLevel,
            Long updatedByCounselorId
    ) {
        validateRequest(childId, domainId, gameId, difficultyLevel, updatedByCounselorId);

        if (!trainingAssignmentRepository.existsChild(childId, updatedByCounselorId)) {
            throw notFound("CHILD_NOT_FOUND", "아동을 찾을 수 없습니다.", "childId", childId);
        }
        if (!repository.existsGameInDomain(domainId, gameId)) {
            throw notFound(
                    "GAME_NOT_FOUND_IN_DOMAIN",
                    "해당 영역에서 게임을 찾을 수 없습니다.",
                    "gameId",
                    gameId
            );
        }

        ChildGameProfileRow existing = repository.findByChildIdAndGameId(
                childId,
                gameId
        ).orElse(null);

        if (existing == null) {
            return repository.insert(childId, gameId, difficultyLevel, updatedByCounselorId)
                    .orElseThrow(() -> new IllegalStateException("Failed to create child game profile"));
        }

        return repository.updateDifficultyLevel(
                        existing.childGameProfileId(),
                        difficultyLevel,
                        updatedByCounselorId
                )
                .orElseThrow(() -> new IllegalStateException("Failed to update child game profile"));
    }

    private void validateRequest(
            Long childId,
            Long domainId,
            Long gameId,
            Integer difficultyLevel,
            Long updatedByCounselorId
    ) {
        if (childId == null || childId <= 0) {
            throw validationError("childId", childId);
        }
        if (domainId == null || domainId <= 0) {
            throw validationError("domainId", domainId);
        }
        if (gameId == null || gameId <= 0) {
            throw validationError("gameId", gameId);
        }
        if (difficultyLevel == null || difficultyLevel <= 0) {
            throw validationError("difficultyLevel", difficultyLevel);
        }
        if (updatedByCounselorId == null || updatedByCounselorId <= 0) {
            throw validationError("updatedByCounselorId", updatedByCounselorId);
        }
    }

    private BusinessException validationError(String field, Object value) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "요청값 검증에 실패했습니다.",
                List.of(Map.of("field", field, "reason", "invalid", "value", value))
        );
    }

    private BusinessException notFound(String code, String message, String field, Object value) {
        return new BusinessException(
                HttpStatus.NOT_FOUND,
                code,
                message,
                List.of(Map.of("field", field, "reason", "not_found", "value", value))
        );
    }
}
