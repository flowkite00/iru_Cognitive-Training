package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.ChildRecord;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.DomainAverage;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.FocusAverage;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.SessionGameHeader;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorDashboardRepository.TrainingSessionHeader;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGamesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameStatisticsRoundResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameStatisticsResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameStatisticsSummaryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.PageResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.PentagonScoreResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionHistoryItemResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionHistoryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionProblemGraphGameResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionProblemGraphResponse;
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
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

    private static final long DEFAULT_DOMAIN_ID = 1L;
    private static final int DEFAULT_GRAPH_MODE = 1;
    private static final String ATTENTION = "ATTENTION";
    private static final String MEMORY = "MEMORY";
    private static final String LANGUAGE = "LANGUAGE";
    private static final String PROBLEM_SOLVING = "PROBLEM_SOLVING";

    private final CounselorDashboardRepository repository;

    public CounselorDashboardService(CounselorDashboardRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public DashboardResponse getDashboard(
            Long childId,
            LocalDate fromDate,
            LocalDate toDate,
            HttpServletRequest httpServletRequest
    ) {
        validateRequest(childId, fromDate, toDate);
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        ChildRecord child = repository.findChild(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        FocusAverage focusAverage = repository.findFocusAverage(childId, fromDate, toDate);
        List<DomainAverage> domainAverages = repository.findDomainAverages(childId, fromDate, toDate);
        PentagonScoreResponse latestPentagon = toPentagon(focusAverage, domainAverages);

        return new DashboardResponse(childId, child.name(), latestPentagon);
    }

    @Transactional(readOnly = true)
    public TrainingSessionCalendarResponse getTrainingSessionCalendar(
            Long childId,
            Integer year,
            Integer month,
            HttpServletRequest httpServletRequest
    ) {
        validateCalendarRequest(childId, year, month);
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        repository.findChild(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        LocalDate monthStart = LocalDate.of(year, month, 1);
        return new TrainingSessionCalendarResponse(
                childId,
                year,
                month,
                repository.findCalendarItems(childId, monthStart, monthStart.plusMonths(1))
        );
    }

    @Transactional(readOnly = true)
    public TrainingSessionHistoryResponse getTrainingSessionHistory(
            Long childId,
            Integer page,
            Integer size,
            HttpServletRequest httpServletRequest
    ) {
        validatePageRequest(childId, page, size);
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        repository.findChild(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        long totalElements = repository.countTrainingSessionHistoryItems(childId);
        List<TrainingSessionHistoryItemResponse> content = repository.findTrainingSessionHistoryItems(
                childId,
                page,
                size
        );
        int totalPages = size == 0 ? 0 : (int) Math.ceil((double) totalElements / size);

        return new TrainingSessionHistoryResponse(
                content,
                new PageResponse(page, size, totalElements, totalPages)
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

    @Transactional(readOnly = true)
    public DomainGameStatisticsResponse getDomainGameStatistics(
            Long childId,
            Long domainId,
            Long gameId,
            HttpServletRequest httpServletRequest
    ) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        if (domainId == null) {
            throw validationError("domainId", "required");
        }
        if (domainId <= 0) {
            throw validationError("domainId", "must_be_positive");
        }
        if (gameId != null && gameId <= 0) {
            throw validationError("gameId", "must_be_positive");
        }
        repository.findChild(childId, authenticatedCounselor.counselorId())
                .orElseThrow(() -> notFound("CHILD_NOT_FOUND", "Child not found.", "childId", childId));

        List<DomainGameResponse> games = repository.findGamesByDomain(domainId);
        if (games.isEmpty()) {
            throw notFound("GAME_NOT_FOUND", "Game not found.", "domainId", domainId);
        }

        DomainGameResponse selectedGame = resolveSelectedGame(games, gameId);
        Long selectedGameId = selectedGame == null ? null : selectedGame.gameId();
        List<DomainGameStatisticsRoundResponse> rounds = selectedGameId == null
                ? repository.findDomainGameStatisticsRounds(childId, domainId)
                : repository.findGameStatisticsRounds(childId, domainId, selectedGameId);

        return new DomainGameStatisticsResponse(
                childId,
                domainId,
                selectedGameId,
                selectedGame == null ? null : selectedGame.gameName(),
                games,
                toDomainGameStatisticsSummary(rounds),
                repository.findDifficultyBoundaries(childId, domainId, selectedGameId),
                rounds
        );
    }

    @Transactional(readOnly = true)
    public TrainingSessionProblemGraphResponse getTrainingSessionProblemGraph(
            Long sessionId,
            Long domainId,
            Long gameId,
            Integer mode,
            HttpServletRequest httpServletRequest
    ) {
        if (sessionId == null) {
            throw validationError("sessionId", "required");
        }
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(httpServletRequest);
        Long normalizedDomainId = domainId == null ? DEFAULT_DOMAIN_ID : domainId;
        if (normalizedDomainId <= 0) {
            throw validationError("domainId", "must_be_positive");
        }
        if (gameId != null && gameId <= 0) {
            throw validationError("gameId", "must_be_positive");
        }

        int normalizedMode = mode == null ? DEFAULT_GRAPH_MODE : mode;
        if (normalizedMode < 1 || normalizedMode > 2) {
            throw validationError("mode", "out_of_range");
        }

        TrainingSessionHeader session = repository.findTrainingSessionHeader(
                        sessionId,
                        authenticatedCounselor.counselorId()
                )
                .orElseThrow(() -> notFound(
                        "TRAINING_SESSION_NOT_FOUND",
                        "Training session not found.",
                        "sessionId",
                        sessionId
                ));

        List<TrainingSessionProblemGraphGameResponse> games = repository
                .findSessionGames(sessionId, normalizedDomainId, gameId)
                .stream()
                .map(game -> toProblemGraphGame(game, normalizedMode))
                .toList();

        return new TrainingSessionProblemGraphResponse(
                session.trainingSessionId(),
                normalizedDomainId,
                gameId,
                normalizedMode,
                session.startedAt(),
                session.endedAt(),
                games
        );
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

    private void validatePageRequest(Long childId, Integer page, Integer size) {
        if (childId == null) {
            throw validationError("childId", "required");
        }
        if (page == null) {
            throw validationError("page", "required");
        }
        if (size == null) {
            throw validationError("size", "required");
        }
        if (page < 0) {
            throw validationError("page", "must_be_zero_or_positive");
        }
        if (size < 1 || size > 100) {
            throw validationError("size", "out_of_range");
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

    private TrainingSessionProblemGraphGameResponse toProblemGraphGame(SessionGameHeader game, int mode) {
        return new TrainingSessionProblemGraphGameResponse(
                game.sessionGameId(),
                game.domainId(),
                game.gameId(),
                game.gameName(),
                repository.findProblemGraphPoints(game.sessionGameId(), mode)
        );
    }

    private DomainGameResponse resolveSelectedGame(List<DomainGameResponse> games, Long gameId) {
        if (gameId == null) {
            return null;
        }
        return games.stream()
                .filter(game -> game.gameId().equals(gameId))
                .findFirst()
                .orElseThrow(() -> notFound("GAME_NOT_FOUND", "Game not found.", "gameId", gameId));
    }

    private DomainGameStatisticsSummaryResponse toDomainGameStatisticsSummary(
            List<DomainGameStatisticsRoundResponse> rounds
    ) {
        DomainGameStatisticsRoundResponse latest = rounds.isEmpty() ? null : rounds.get(rounds.size() - 1);
        return new DomainGameStatisticsSummaryResponse(
                latest == null ? null : roundScore(latest.accuracyPercent()),
                latest == null ? null : roundScore(latest.avgFocusScore()),
                latest == null ? null : roundScore(latest.avgReactionMs()),
                rounds.size(),
                rounds.stream()
                        .map(DomainGameStatisticsRoundResponse::fast200MsCount)
                        .filter(value -> value != null)
                        .mapToInt(Integer::intValue)
                        .sum(),
                rounds.stream()
                        .map(DomainGameStatisticsRoundResponse::awayCount)
                        .filter(value -> value != null)
                        .mapToInt(Integer::intValue)
                        .sum(),
                rounds.stream()
                        .map(DomainGameStatisticsRoundResponse::focusLapseCount)
                        .filter(value -> value != null)
                        .mapToInt(Integer::intValue)
                        .sum(),
                average(rounds.stream().map(DomainGameStatisticsRoundResponse::accuracyPercent).toList()),
                average(rounds.stream().map(DomainGameStatisticsRoundResponse::avgFocusScore).toList()),
                average(rounds.stream().map(DomainGameStatisticsRoundResponse::avgReactionMs).toList())
        );
    }

    private Double average(List<Double> values) {
        List<Double> nonNullValues = values.stream()
                .filter(value -> value != null)
                .toList();
        if (nonNullValues.isEmpty()) {
            return null;
        }
        double average = nonNullValues.stream()
                .mapToDouble(Double::doubleValue)
                .average()
                .orElse(0.0);
        return roundScore(average);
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

    private AuthenticatedCounselor currentCounselor(HttpServletRequest request) {
        Object authenticatedCounselor = request.getAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE);
        if (authenticatedCounselor instanceof AuthenticatedCounselor value) {
            return value;
        }
        throw new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "UNAUTHORIZED",
                "Authentication is required.",
                List.of()
        );
    }
}
