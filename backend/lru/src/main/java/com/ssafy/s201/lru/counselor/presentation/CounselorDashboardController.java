package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorDashboardService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DashboardResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.DomainGamesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorDashboardDtos.TrainingSessionCalendarResponse;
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

    @GetMapping("/games")
    public DomainGamesResponse getGamesByDomain(
            @RequestParam Long domainId
    ) {
        return service.getGamesByDomain(domainId);
    }
}
