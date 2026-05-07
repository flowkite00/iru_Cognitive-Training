package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.ChildRecord;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.DomainAverage;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.FocusAverage;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGamesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.PentagonScoreResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarResponse;
import com.ssafy.s201.lru.global.exception.BusinessException;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CounselorDashboardService {

    private static final String ATTENTION = "ATTENTION";
    private static final String MEMORY = "MEMORY";
    private static final String LANGUAGE = "LANGUAGE";
    private static final String PROBLEM_SOLVING = "PROBLEM_SOLVING";

    private final CounselorDashboardRepository repository;

    public CounselorDashboardService(CounselorDashboardRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboard(Long childId, LocalDate fromDate, LocalDate toDate) {
        validateRequest(childId, fromDate, toDate);
        ChildRecord child = repository.findChild(childId)
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        FocusAverage focusAverage = repository.findFocusAverage(childId, fromDate, toDate);
        List<DomainAverage> domainAverages = repository.findDomainAverages(childId, fromDate, toDate);
        PentagonScoreResponse latestPentagon = toPentagon(focusAverage, domainAverages);

        return new DashboardResponse(childId, child.name(), latestPentagon);
    }

    @Transactional(readOnly = true)
    public TrainingSessionCalendarResponse getTrainingSessionCalendar(Long childId, Integer year, Integer month) {
        validateCalendarRequest(childId, year, month);
        repository.findChild(childId)
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        LocalDate monthStart = LocalDate.of(year, month, 1);
        return new TrainingSessionCalendarResponse(
                childId,
                year,
                month,
                repository.findCompletedSessionsForCalendar(childId, monthStart, monthStart.plusMonths(1))
        );
    }

    @Transactional(readOnly = true)
    public DomainGamesResponse getGamesByDomain(Long domainId) {
        if (domainId == null) {
            throw validationError("domainId", "required");
        }
        if (domainId <= 0) {
            throw validationError("domainId", "must_be_positive");
        }
        return new DomainGamesResponse(domainId, repository.findGamesByDomain(domainId));
    }

    private void validateRequest(Long childId, LocalDate fromDate, LocalDate toDate) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (fromDate != null && toDate != null && fromDate.isAfter(toDate)) {
            throw validationError("fromDate", "must_be_before_or_equal_to_toDate");
        }
    }

    private void validateCalendarRequest(Long childId, Integer year, Integer month) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (year == null) {
            throw validationError("year", "required");
        }
        if (month == null) {
            throw validationError("month", "required");
        }
        if (year < 2000 || year > 2100) {
            throw validationError("year", "out_of_range");
        }
        if (month < 1 || month > 12) {
            throw validationError("month", "out_of_range");
        }
    }

    private PentagonScoreResponse toPentagon(FocusAverage focusAverage, List<DomainAverage> domainAverages) {
        Map<String, Double> scores = new LinkedHashMap<>();
        LocalDateTime measuredAt = focusAverage == null ? null : focusAverage.measuredAt();

        for (DomainAverage average : domainAverages) {
            String category = resolveCategory(average.domainId(), average.domainCode()).orElse(null);
            if (category != null) {
                scores.put(category, roundScore(average.score()));
            }
            if (average.measuredAt() != null && (measuredAt == null || average.measuredAt().isAfter(measuredAt))) {
                measuredAt = average.measuredAt();
            }
        }

        return new PentagonScoreResponse(
                roundScore(focusAverage == null ? null : focusAverage.score()),
                scores.get(ATTENTION),
                scores.get(MEMORY),
                scores.get(LANGUAGE),
                scores.get(PROBLEM_SOLVING),
                measuredAt
        );
    }

    private Optional<String> resolveCategory(Long domainId, String domainCode) {
        String normalized = domainCode == null ? "" : domainCode.trim().toUpperCase(Locale.ROOT);
        if (Set.of("ATTENTION", "FOCUS_ATTENTION").contains(normalized) || Long.valueOf(1L).equals(domainId)) {
            return Optional.of(ATTENTION);
        }
        if (Set.of("MEMORY", "WORKING_MEMORY").contains(normalized) || Long.valueOf(2L).equals(domainId)) {
            return Optional.of(MEMORY);
        }
        if (Set.of("LANGUAGE", "COMMUNICATION").contains(normalized) || Long.valueOf(3L).equals(domainId)) {
            return Optional.of(LANGUAGE);
        }
        if (Set.of("PROBLEM_SOLVING", "PROBLEM", "EXECUTIVE_FUNCTION").contains(normalized)
                || Long.valueOf(4L).equals(domainId)) {
            return Optional.of(PROBLEM_SOLVING);
        }
        return Optional.empty();
    }

    private Double roundScore(Double value) {
        if (value == null) {
            return null;
        }
        return Math.round(value * 10.0) / 10.0;
    }

    private BusinessException validationError(String field, String reason) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Invalid request value.",
                List.of(Map.of("field", field, "reason", reason))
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
