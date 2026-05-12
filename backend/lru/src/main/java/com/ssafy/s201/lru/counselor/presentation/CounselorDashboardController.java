package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorDashboardService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGamesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGameStatisticsResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionHistoryResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionProblemGraphResponse;
import java.time.LocalDate;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor")
public class CounselorDashboardController {

    private final CounselorDashboardService service;

    public CounselorDashboardController(CounselorDashboardService service) {
        this.service = service;
    }

    @GetMapping("/children/{childId}/dashboard")
    public DashboardResponse getDashboard(
            @PathVariable Long childId,
            @RequestParam(required = false) LocalDate fromDate,
            @RequestParam(required = false) LocalDate toDate
    ) {
        return service.getDashboard(childId, fromDate, toDate);
    }

    @GetMapping("/children/{childId}/training-sessions/calendar")
    public TrainingSessionCalendarResponse getTrainingSessionCalendar(
            @PathVariable Long childId,
            @RequestParam Integer year,
            @RequestParam Integer month
    ) {
        return service.getTrainingSessionCalendar(childId, year, month);
    }

    @GetMapping("/children/{childId}/training-sessions")
    public TrainingSessionHistoryResponse getTrainingSessionHistory(
            @PathVariable Long childId,
            @RequestParam(defaultValue = "0") Integer page,
            @RequestParam(defaultValue = "10") Integer size
    ) {
        return service.getTrainingSessionHistory(childId, page, size);
    }

    @GetMapping("/games")
    public DomainGamesResponse getGamesByDomain(
            @RequestParam Long domainId
    ) {
        return service.getGamesByDomain(domainId);
    }

    @GetMapping("/children/{childId}/domains/{domainId}/game-statistics")
    public DomainGameStatisticsResponse getDomainGameStatistics(
            @PathVariable Long childId,
            @PathVariable Long domainId,
            @RequestParam(required = false) Long gameId
    ) {
        return service.getDomainGameStatistics(childId, domainId, gameId);
    }

    @GetMapping("/training-sessions/{sessionId}/problem-graph")
    public TrainingSessionProblemGraphResponse getTrainingSessionProblemGraph(
            @PathVariable Long sessionId,
            @RequestParam(required = false) Long domainId,
            @RequestParam(required = false) Long gameId,
            @RequestParam(required = false) Integer mode
    ) {
        return service.getTrainingSessionProblemGraph(sessionId, domainId, gameId, mode);
    }
}
