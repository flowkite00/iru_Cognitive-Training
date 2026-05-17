package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.CounselorTrainingAssignmentRepository;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.CreateTrainingAssignmentItemRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.CreateTrainingAssignmentRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.DeleteTrainingAssignmentResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.PageResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentListResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentSummaryResponse;
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CounselorTrainingAssignmentService {

    private static final String IN_PROGRESS_STATUS = "progressing";
    private static final int REQUIRED_ITEM_COUNT = 4;
    private static final int MAX_PAGE_SIZE = 100;

    private final CounselorTrainingAssignmentRepository repository;
    private final ChildGameProfileService childGameProfileService;

    public CounselorTrainingAssignmentService(
            CounselorTrainingAssignmentRepository repository,
            ChildGameProfileService childGameProfileService
    ) {
        this.repository = repository;
        this.childGameProfileService = childGameProfileService;
    }

    @Transactional
    public TrainingAssignmentDetailResponse createTrainingAssignment(
            Long childId,
            CreateTrainingAssignmentRequest request,
            HttpServletRequest httpServletRequest
    ) {
        validateCreateRequest(childId, request);
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        if (!repository.existsChild(childId, authenticatedCounselor.counselorId())) {
            throw notFound("CHILD_NOT_FOUND", "아동을 찾을 수 없습니다.", "childId", childId);
        }

        String normalizedExecutionMode = request.executionMode().trim();
        long counselorId = authenticatedCounselor.counselorId();
        long assignmentId = upsertTrainingAssignment(childId, counselorId, normalizedExecutionMode, request);
        upsertChildGameProfiles(childId, counselorId, request.items());

        return repository.findDetailById(assignmentId)
                .orElseThrow(() -> notFound(
                        "TRAINING_ASSIGNMENT_NOT_FOUND",
                        "훈련 배정을 찾을 수 없습니다.",
                        "assignmentId",
                        assignmentId
                ));
    }

    @Transactional(readOnly = true)
    public TrainingAssignmentListResponse getTrainingAssignments(
            Long childId,
            LocalDate date,
            String executionMode,
            int page,
            int size,
            HttpServletRequest httpServletRequest
    ) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        if (!repository.existsChild(childId, authenticatedCounselor.counselorId())) {
            throw notFound("CHILD_NOT_FOUND", "아동을 찾을 수 없습니다.", "childId", childId);
        }

        int normalizedPage = Math.max(page, 0);
        int normalizedSize = normalizePageSize(size);
        String normalizedExecutionMode = normalizeBlankToNull(executionMode);
        long totalElements = repository.countSummaries(
                childId,
                authenticatedCounselor.counselorId(),
                date,
                normalizedExecutionMode
        );
        List<TrainingAssignmentSummaryResponse> content = repository.findSummaries(
                childId,
                authenticatedCounselor.counselorId(),
                date,
                normalizedExecutionMode,
                normalizedPage,
                normalizedSize
        );

        int totalPages = totalElements == 0
                ? 0
                : (int) Math.ceil((double) totalElements / normalizedSize);
        return new TrainingAssignmentListResponse(
                content,
                new PageResponse(normalizedPage, normalizedSize, totalElements, totalPages)
        );
    }

    @Transactional(readOnly = true)
    public TrainingAssignmentDetailResponse getTrainingAssignment(
            Long assignmentId,
            HttpServletRequest httpServletRequest
    ) {
        if (assignmentId == null) {
            throw validationError("assignmentId", "required");
        }
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        return repository.findDetailById(assignmentId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound(
                        "TRAINING_ASSIGNMENT_NOT_FOUND",
                        "훈련 배정을 찾을 수 없습니다.",
                        "assignmentId",
                        assignmentId
                ));
    }

    @Transactional
    public DeleteTrainingAssignmentResponse deleteTrainingAssignment(
            Long assignmentId,
            HttpServletRequest httpServletRequest
    ) {
        if (assignmentId == null) {
            throw validationError("assignmentId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        TrainingAssignmentDetailResponse assignment = repository.findDetailById(
                        assignmentId,
                        authenticatedCounselor.counselorId()
                )
                .orElseThrow(() -> notFound(
                        "TRAINING_ASSIGNMENT_NOT_FOUND",
                        "훈련 배정을 찾을 수 없습니다.",
                        "assignmentId",
                        assignmentId
                ));

        if (repository.hasAnySession(assignmentId)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "TRAINING_ASSIGNMENT_NOT_DELETABLE",
                    "이미 세션이 생성된 훈련 배정입니다.",
                    List.of(Map.of("field", "assignmentId", "reason", "session_exists", "value", assignmentId))
            );
        }

        repository.deleteTrainingAssignmentItems(assignmentId);
        boolean deleted = repository.deleteTrainingAssignment(
                assignmentId,
                authenticatedCounselor.counselorId()
        );
        if (!deleted) {
            throw notFound(
                    "TRAINING_ASSIGNMENT_NOT_FOUND",
                    "훈련 배정을 찾을 수 없습니다.",
                    "assignmentId",
                    assignmentId
            );
        }

        return new DeleteTrainingAssignmentResponse(assignmentId, true);
    }

    private long upsertTrainingAssignment(
            Long childId,
            long counselorId,
            String executionMode,
            CreateTrainingAssignmentRequest request
    ) {
        return repository.findLatestAssignmentIdForDate(childId, executionMode, request.dueDate())
                .map(existingAssignmentId -> updateExistingAssignment(existingAssignmentId, counselorId, executionMode, request))
                .orElseGet(() -> createNewAssignment(childId, counselorId, executionMode, request));
    }

    private long createNewAssignment(
            Long childId,
            long counselorId,
            String executionMode,
            CreateTrainingAssignmentRequest request
    ) {
        long assignmentId = repository.insertTrainingAssignment(
                childId,
                counselorId,
                executionMode,
                IN_PROGRESS_STATUS,
                toDueAt(request.dueDate())
        );
        replaceAssignmentItems(assignmentId, request.items());
        return assignmentId;
    }

    private long updateExistingAssignment(
            long assignmentId,
            long counselorId,
            String executionMode,
            CreateTrainingAssignmentRequest request
    ) {
        if (repository.hasAnySession(assignmentId)) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "TRAINING_ASSIGNMENT_NOT_EDITABLE",
                    "이미 세션이 생성된 훈련 배정은 수정할 수 없습니다.",
                    List.of(Map.of("field", "trainingAssignmentId", "reason", "session_exists", "value", assignmentId))
            );
        }

        repository.updateTrainingAssignment(
                assignmentId,
                counselorId,
                executionMode,
                IN_PROGRESS_STATUS,
                toDueAt(request.dueDate())
        );
        replaceAssignmentItems(assignmentId, request.items());
        return assignmentId;
    }

    private LocalDateTime toDueAt(LocalDate dueDate) {
        return dueDate.atTime(23, 59, 59);
    }

    private void replaceAssignmentItems(long assignmentId, List<CreateTrainingAssignmentItemRequest> items) {
        repository.deleteTrainingAssignmentItems(assignmentId);
        for (int index = 0; index < items.size(); index++) {
            repository.insertTrainingAssignmentItem(assignmentId, items.get(index), index + 1);
        }
    }

    private void upsertChildGameProfiles(Long childId, long counselorId, List<CreateTrainingAssignmentItemRequest> items) {
        for (CreateTrainingAssignmentItemRequest item : items) {
            childGameProfileService.upsertDifficultyProfile(
                    childId,
                    item.domainId(),
                    item.gameId(),
                    item.difficultyLevelSnapshot(),
                    counselorId
            );
        }
    }

    private void validateCreateRequest(Long childId, CreateTrainingAssignmentRequest request) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (request == null) {
            throw validationError("body", "required");
        }
        if (isBlank(request.executionMode())) {
            throw validationError("executionMode", "required");
        }
        if (request.dueDate() == null) {
            throw validationError("dueDate", "required");
        }
        if (request.items() == null || request.items().size() != REQUIRED_ITEM_COUNT) {
            throw validationError("items", "size_must_be_4");
        }
        for (int index = 0; index < request.items().size(); index++) {
            validateItem(request.items().get(index), index);
        }
    }

    private void validateItem(CreateTrainingAssignmentItemRequest item, int index) {
        if (item == null) {
            throw validationError("items[" + index + "]", "required");
        }
        if (item.domainId() == null) {
            throw validationError("items[" + index + "].domainId", "required");
        }
        if (item.gameId() == null) {
            throw validationError("items[" + index + "].gameId", "required");
        }
        if (item.difficultyLevelSnapshot() == null) {
            throw validationError("items[" + index + "].difficultyLevelSnapshot", "required");
        }
    }

    private int normalizePageSize(int size) {
        if (size <= 0) {
            return 10;
        }
        return Math.min(size, MAX_PAGE_SIZE);
    }

    private String normalizeBlankToNull(String value) {
        if (isBlank(value)) {
            return null;
        }
        return value.trim();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private AuthenticatedCounselor currentCounselor(HttpServletRequest request) {
        Object authenticatedCounselor = request.getAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE);
        if (authenticatedCounselor instanceof AuthenticatedCounselor value) {
            return value;
        }
        throw unauthorized();
    }

    private BusinessException validationError(String field, String reason) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "요청값 검증에 실패했습니다.",
                List.of(Map.of("field", field, "reason", reason))
        );
    }

    private BusinessException unauthorized() {
        return new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "AUTH_UNAUTHORIZED",
                "Authentication is required.",
                List.of()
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
