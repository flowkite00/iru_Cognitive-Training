package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorAssistantService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/counselor/assistant")
public class CounselorAssistantController {

    private final CounselorAssistantService service;

    public CounselorAssistantController(CounselorAssistantService service) {
        this.service = service;
    }

    @PostMapping("/query")
    public AssistantQueryResponse query(
            @RequestBody AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.query(request, httpServletRequest);
    }
}
