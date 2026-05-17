package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorTrainingAssignmentService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.CreateTrainingAssignmentRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.DeleteTrainingAssignmentResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorTrainingAssignmentDtos.TrainingAssignmentListResponse;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor")
public class CounselorTrainingAssignmentController {

    private final CounselorTrainingAssignmentService service;

    public CounselorTrainingAssignmentController(CounselorTrainingAssignmentService service) {
        this.service = service;
    }

    @PostMapping("/children/{childId}/training-assignments")
    public TrainingAssignmentDetailResponse createTrainingAssignment(
            @PathVariable Long childId,
            @RequestBody CreateTrainingAssignmentRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.createTrainingAssignment(childId, request, httpServletRequest);
    }

    @GetMapping("/children/{childId}/training-assignments")
    public TrainingAssignmentListResponse getTrainingAssignments(
            @PathVariable Long childId,
            @RequestParam(required = false) LocalDate date,
            @RequestParam(required = false) String executionMode,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            HttpServletRequest httpServletRequest
    ) {
        return service.getTrainingAssignments(childId, date, executionMode, page, size, httpServletRequest);
    }

    @GetMapping("/training-assignments/{assignmentId}")
    public TrainingAssignmentDetailResponse getTrainingAssignment(
            @PathVariable Long assignmentId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getTrainingAssignment(assignmentId, httpServletRequest);
    }

    @DeleteMapping("/training-assignments/{assignmentId}")
    public DeleteTrainingAssignmentResponse deleteTrainingAssignment(
            @PathVariable Long assignmentId,
            HttpServletRequest httpServletRequest
    ) {
        return service.deleteTrainingAssignment(assignmentId, httpServletRequest);
    }
}
