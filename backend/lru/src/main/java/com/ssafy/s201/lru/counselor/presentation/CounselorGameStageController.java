package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.ChildGameProfileService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildGameStagesResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor")
public class CounselorGameStageController {

    private final ChildGameProfileService childGameProfileService;

    public CounselorGameStageController(ChildGameProfileService childGameProfileService) {
        this.childGameProfileService = childGameProfileService;
    }

    @GetMapping("/children/{childId}/game-stages")
    public ChildGameStagesResponse getChildGameStages(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return childGameProfileService.getGameStages(childId, httpServletRequest);
    }
}
