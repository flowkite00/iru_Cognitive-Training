package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorAssistantService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantChatMessagesResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAssistantDtos.AssistantQueryResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.MediaType;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.servlet.mvc.method.annotation.StreamingResponseBody;

@RestController
@RequestMapping("/counselor")
public class CounselorAssistantController {

    private final CounselorAssistantService service;

    public CounselorAssistantController(CounselorAssistantService service) {
        this.service = service;
    }

    @PostMapping("/assistant/query")
    public AssistantQueryResponse query(
            @RequestBody AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.query(request, httpServletRequest);
    }

    @PostMapping("/children/{childId}/assistant/query")
    public AssistantQueryResponse queryForChild(
            @PathVariable long childId,
            @RequestBody AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.query(childId, request, httpServletRequest);
    }

    @GetMapping("/children/{childId}/assistant/messages")
    public AssistantChatMessagesResponse getChatMessages(
            @PathVariable long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getChatMessages(childId, httpServletRequest);
    }

    @PostMapping(value = "/assistant/query/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public StreamingResponseBody queryStream(
            @RequestBody AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return outputStream -> service.queryStream(request, httpServletRequest, outputStream);
    }

    @PostMapping(value = "/children/{childId}/assistant/query/stream", produces = MediaType.TEXT_EVENT_STREAM_VALUE)
    public StreamingResponseBody queryStreamForChild(
            @PathVariable long childId,
            @RequestBody AssistantQueryRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return outputStream -> service.queryStream(childId, request, httpServletRequest, outputStream);
    }
}
