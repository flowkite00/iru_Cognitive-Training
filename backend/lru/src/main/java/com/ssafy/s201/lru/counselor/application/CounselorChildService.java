package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.CounselorChildRepository;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildListResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildSummaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.CreateChildRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.DeleteTemporarySerialResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.IssueTemporarySerialRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.PageResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.TemporarySerialResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.UpdateChildRequest;
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.Period;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CounselorChildService {

    private static final int MAX_SERIAL_GENERATION_ATTEMPTS = 5;
    private static final int MAX_TEMP_SERIAL_GENERATION_ATTEMPTS = 5;
    private static final int DEFAULT_PAGE_SIZE = 10;
    private static final int MAX_PAGE_SIZE = 100;
    private static final int MIN_NAME_LENGTH = 1;
    private static final int MAX_NAME_LENGTH = 50;
    private static final int MAX_GUARDIAN_NAME_LENGTH = 100;
    private static final int MAX_GUARDIAN_PHONE_LENGTH = 50;
    private static final String ACTIVE_STATUS = "ACTIVE";
    private static final String INACTIVE_STATUS = "INACTIVE";
    private static final String ALL_STATUS = "ALL";
    private static final Set<String> ALLOWED_CHILD_LIST_STATUSES = Set.of(
            ACTIVE_STATUS,
            INACTIVE_STATUS,
            ALL_STATUS
    );
    private static final Set<String> ALLOWED_GENDERS = Set.of("MALE", "FEMALE", "OTHER");
    private static final Set<Integer> ALLOWED_TEMP_SERIAL_VALID_DAYS = Set.of(1, 2, 3);
    private static final Pattern GUARDIAN_PHONE_PATTERN = Pattern.compile(
            "^(01[0-9]|02|0[3-9][0-9])-?\\d{3,4}-?\\d{4}$"
    );
    private static final Pattern PRIMARY_SERIAL_CODE_PATTERN = Pattern.compile("^CH-[A-HJ-NP-Z2-9]{8}$");
    private static final Pattern TEMP_SERIAL_CODE_PATTERN = Pattern.compile("^TMP-[A-HJ-NP-Z2-9]{8}$");

    private final CounselorChildRepository repository;
    private final ChildPrimarySerialCodeGenerator primarySerialCodeGenerator;
    private final TemporarySerialCodeGenerator temporarySerialCodeGenerator;

    public CounselorChildService(
            CounselorChildRepository repository,
            ChildPrimarySerialCodeGenerator primarySerialCodeGenerator,
            TemporarySerialCodeGenerator temporarySerialCodeGenerator
    ) {
        this.repository = repository;
        this.primarySerialCodeGenerator = primarySerialCodeGenerator;
        this.temporarySerialCodeGenerator = temporarySerialCodeGenerator;
    }

    @Transactional(readOnly = true)
    public ChildDetailResponse getChild(Long childId, HttpServletRequest httpServletRequest) {
        if (childId == null) {
            throw validationError("childId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        return repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));
    }

    @Transactional(readOnly = true)
    public TemporarySerialResponse getTemporarySerial(Long childId, HttpServletRequest httpServletRequest) {
        if (childId == null) {
            throw validationError("childId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        return repository.findActiveTemporarySerial(childId).orElse(null);
    }

    @Transactional
    public TemporarySerialResponse issueTemporarySerial(
            Long childId,
            IssueTemporarySerialRequest request,
            HttpServletRequest httpServletRequest
    ) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (request == null) {
            throw validationError("body", "required");
        }
        validateTemporarySerialValidDays(request.validDays());

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        Optional<TemporarySerialResponse> existingActiveSerial = repository.findActiveTemporarySerial(childId);
        if (existingActiveSerial.isPresent()) {
            return existingActiveSerial.get();
        }

        LocalDateTime expiresAt = LocalDateTime.now().plusDays(request.validDays());
        for (int attempt = 0; attempt < MAX_TEMP_SERIAL_GENERATION_ATTEMPTS; attempt++) {
            String tempSerialCode = temporarySerialCodeGenerator.generate();
            validateTemporarySerialCode(tempSerialCode);
            if (repository.existsByTemporarySerialCode(tempSerialCode)) {
                continue;
            }

            try {
                return repository.insertTemporarySerial(
                                childId,
                                authenticatedCounselor.counselorId(),
                                tempSerialCode,
                                request.validDays(),
                                ACTIVE_STATUS,
                                expiresAt
                        )
                        .orElseThrow(() -> new IllegalStateException("Failed to issue temporary serial"));
            } catch (DataIntegrityViolationException exception) {
                if (attempt == MAX_TEMP_SERIAL_GENERATION_ATTEMPTS - 1) {
                    throw exception;
                }
            }
        }

        throw new IllegalStateException("Failed to generate unique temporary serial code");
    }

    @Transactional
    public DeleteTemporarySerialResponse deleteTemporarySerial(Long childId, HttpServletRequest httpServletRequest) {
        if (childId == null) {
            throw validationError("childId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        return repository.deleteActiveTemporarySerial(childId)
                .orElseThrow(() -> notFound(
                        "TEMP_SERIAL_NOT_FOUND",
                        "Active temporary serial not found.",
                        "childId",
                        childId
                ));
    }

    @Transactional
    public ChildDetailResponse deactivateChild(Long childId, HttpServletRequest httpServletRequest) {
        if (childId == null) {
            throw validationError("childId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        ChildDetailResponse currentChild = repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        if (INACTIVE_STATUS.equalsIgnoreCase(currentChild.status())) {
            return currentChild;
        }

        if (repository.hasActiveTrainingSession(childId, authenticatedCounselor.counselorId())) {
            throw new BusinessException(
                    HttpStatus.CONFLICT,
                    "CHILD_HAS_ACTIVE_TRAINING_SESSION",
                    "Child has an active training session.",
                    List.of(Map.of("field", "childId", "reason", "active_training_session", "value", childId))
            );
        }

        return repository.updateChildStatus(
                        childId,
                        authenticatedCounselor.counselorId(),
                        INACTIVE_STATUS
                )
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));
    }

    @Transactional
    public ChildDetailResponse activateChild(Long childId, HttpServletRequest httpServletRequest) {
        if (childId == null) {
            throw validationError("childId", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        ChildDetailResponse currentChild = repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        if (ACTIVE_STATUS.equalsIgnoreCase(currentChild.status())) {
            return currentChild;
        }

        return repository.updateChildStatus(
                        childId,
                        authenticatedCounselor.counselorId(),
                        ACTIVE_STATUS
                )
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));
    }

    @Transactional
    public ChildDetailResponse updateChild(
            Long childId,
            UpdateChildRequest request,
            HttpServletRequest httpServletRequest
    ) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (request == null) {
            throw validationError("body", "required");
        }

        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        ChildDetailResponse currentChild = repository.findChildById(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        String mergedName = request.name() != null ? request.name().trim() : currentChild.name();
        LocalDate mergedBirthDate = request.birthDate() != null ? request.birthDate() : currentChild.birthDate();
        String mergedGender = request.gender() != null
                ? request.gender().trim().toUpperCase(Locale.ROOT)
                : currentChild.gender();
        String mergedGuardianName = request.guardianName() != null
                ? request.guardianName().trim()
                : currentChild.guardianName();
        String mergedGuardianPhone = request.guardianPhone() != null
                ? request.guardianPhone().trim()
                : currentChild.guardianPhone();
        String mergedMemo = request.memo() != null ? normalizeBlankToNull(request.memo()) : currentChild.memo();

        validateMergedChildValues(
                mergedName,
                mergedBirthDate,
                mergedGender,
                mergedGuardianName,
                mergedGuardianPhone
        );

        Integer recalculatedAge = calculateAge(mergedBirthDate);
        return repository.updateChild(
                        childId,
                        authenticatedCounselor.counselorId(),
                        mergedName,
                        mergedBirthDate,
                        mergedGender,
                        mergedGuardianName,
                        mergedGuardianPhone,
                        mergedMemo,
                        recalculatedAge
                )
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));
    }

    @Transactional(readOnly = true)
    public ChildListResponse getChildren(
            String keyword,
            String status,
            int page,
            int size,
            HttpServletRequest httpServletRequest
    ) {
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        int normalizedPage = Math.max(page, 0);
        int normalizedSize = normalizePageSize(size);
        String normalizedKeyword = normalizeBlankToNull(keyword);
        String normalizedStatus = normalizeChildListStatus(status);

        long totalElements = repository.countChildren(
                authenticatedCounselor.counselorId(),
                normalizedKeyword,
                normalizedStatus
        );
        List<ChildSummaryResponse> content = repository.findChildren(
                authenticatedCounselor.counselorId(),
                normalizedKeyword,
                normalizedStatus,
                normalizedPage,
                normalizedSize
        );
        int totalPages = totalElements == 0
                ? 0
                : (int) Math.ceil((double) totalElements / normalizedSize);

        return new ChildListResponse(
                content,
                new PageResponse(normalizedPage, normalizedSize, totalElements, totalPages)
        );
    }

    @Transactional
    public ChildDetailResponse createChild(CreateChildRequest request, HttpServletRequest httpServletRequest) {
        validateCreateRequest(request);
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);

        String normalizedName = request.name().trim();
        LocalDate birthDate = request.birthDate();
        String normalizedGender = request.gender().trim().toUpperCase(Locale.ROOT);
        String normalizedGuardianName = request.guardianName().trim();
        String normalizedGuardianPhone = request.guardianPhone().trim();
        String normalizedMemo = normalizeBlankToNull(request.memo());
        Integer age = calculateAge(birthDate);

        for (int attempt = 0; attempt < MAX_SERIAL_GENERATION_ATTEMPTS; attempt++) {
            String primarySerialCode = primarySerialCodeGenerator.generate();
            validatePrimarySerialCode(primarySerialCode);
            if (repository.existsByPrimarySerialCode(primarySerialCode)) {
                continue;
            }

            try {
                return repository.insertChild(
                                authenticatedCounselor.counselorId(),
                                normalizedName,
                                birthDate,
                                normalizedGender,
                                normalizedGuardianName,
                                normalizedGuardianPhone,
                                normalizedMemo,
                                primarySerialCode,
                                ACTIVE_STATUS,
                                age
                        )
                        .orElseThrow(() -> new IllegalStateException("Failed to create child"));
            } catch (DataIntegrityViolationException exception) {
                if (attempt == MAX_SERIAL_GENERATION_ATTEMPTS - 1) {
                    throw exception;
                }
            }
        }

        throw new IllegalStateException("Failed to generate unique primary serial code");
    }

    private void validateCreateRequest(CreateChildRequest request) {
        if (request == null) {
            throw validationError("body", "required");
        }
        validateMergedChildValues(
                request.name(),
                request.birthDate(),
                request.gender(),
                request.guardianName(),
                request.guardianPhone()
        );
    }

    private void validateMergedChildValues(
            String name,
            LocalDate birthDate,
            String gender,
            String guardianName,
            String guardianPhone
    ) {
        validateName(name);
        if (birthDate == null) {
            throw validationError("birthDate", "required");
        }
        if (birthDate.isAfter(LocalDate.now())) {
            throw validationError("birthDate", "must_not_be_in_future");
        }
        validateGender(gender);
        validateRequiredText("guardianName", guardianName, MAX_GUARDIAN_NAME_LENGTH);
        validateGuardianPhone(guardianPhone);
    }

    private void validateRequiredText(String field, String value, int maxLength) {
        if (value == null || value.isBlank()) {
            throw validationError(field, "required");
        }
        if (value.trim().length() > maxLength) {
            throw validationError(field, "too_long");
        }
    }

    private void validateName(String name) {
        if (name == null || name.isBlank()) {
            throw validationError("name", "required");
        }
        int length = name.trim().length();
        if (length < MIN_NAME_LENGTH) {
            throw validationError("name", "too_short");
        }
        if (length > MAX_NAME_LENGTH) {
            throw validationError("name", "too_long");
        }
    }

    private void validateGender(String gender) {
        if (gender == null || gender.isBlank()) {
            throw validationError("gender", "required");
        }
        String normalizedGender = gender.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_GENDERS.contains(normalizedGender)) {
            throw validationError("gender", "invalid_enum");
        }
    }

    private void validateGuardianPhone(String guardianPhone) {
        validateRequiredText("guardianPhone", guardianPhone, MAX_GUARDIAN_PHONE_LENGTH);
        if (!GUARDIAN_PHONE_PATTERN.matcher(guardianPhone.trim()).matches()) {
            throw validationError("guardianPhone", "invalid_format");
        }
    }

    private void validatePrimarySerialCode(String primarySerialCode) {
        if (!PRIMARY_SERIAL_CODE_PATTERN.matcher(primarySerialCode).matches()) {
            throw new IllegalStateException("Generated primary serial code does not match expected pattern");
        }
    }

    private void validateTemporarySerialValidDays(Integer validDays) {
        if (validDays == null) {
            throw validationError("validDays", "required");
        }
        if (!ALLOWED_TEMP_SERIAL_VALID_DAYS.contains(validDays)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "TEMP_SERIAL_INVALID_DURATION",
                    "Temporary serial validDays must be one of 1, 2, or 3.",
                    List.of(Map.of("field", "validDays", "reason", "invalid_duration", "value", validDays))
            );
        }
    }

    private void validateTemporarySerialCode(String tempSerialCode) {
        if (!TEMP_SERIAL_CODE_PATTERN.matcher(tempSerialCode).matches()) {
            throw new IllegalStateException("Generated temporary serial code does not match expected pattern");
        }
    }

    private int normalizePageSize(int size) {
        if (size <= 0) {
            return DEFAULT_PAGE_SIZE;
        }
        return Math.min(size, MAX_PAGE_SIZE);
    }

    private String normalizeChildListStatus(String status) {
        String normalizedStatus = status == null || status.isBlank()
                ? ACTIVE_STATUS
                : status.trim().toUpperCase(Locale.ROOT);
        if (!ALLOWED_CHILD_LIST_STATUSES.contains(normalizedStatus)) {
            throw new BusinessException(
                    HttpStatus.BAD_REQUEST,
                    "VALIDATION_ERROR",
                    "Invalid request value.",
                    List.of(Map.of(
                            "field", "status",
                            "reason", "invalid_enum",
                            "allowed", ALLOWED_CHILD_LIST_STATUSES,
                            "value", status
                    ))
            );
        }
        return normalizedStatus;
    }

    private String normalizeBlankToNull(String value) {
        if (value == null || value.isBlank()) {
            return null;
        }
        return value.trim();
    }

    private Integer calculateAge(LocalDate birthDate) {
        return Period.between(birthDate, LocalDate.now()).getYears();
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
                "Invalid request value.",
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
