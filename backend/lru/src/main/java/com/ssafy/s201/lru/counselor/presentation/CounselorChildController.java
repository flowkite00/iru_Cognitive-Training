package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorChildService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildDetailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.ChildListResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.CreateChildRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.DeleteTemporarySerialResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.IssueTemporarySerialRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.TemporarySerialResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorChildDtos.UpdateChildRequest;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/children")
public class CounselorChildController {

    private final CounselorChildService service;

    public CounselorChildController(CounselorChildService service) {
        this.service = service;
    }

    @GetMapping("/{childId}")
    public ChildDetailResponse getChild(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getChild(childId, httpServletRequest);
    }

    @GetMapping
    public ChildListResponse getChildren(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "10") int size,
            HttpServletRequest httpServletRequest
    ) {
        return service.getChildren(keyword, status, page, size, httpServletRequest);
    }

    @PostMapping
    public ChildDetailResponse createChild(
            @RequestBody CreateChildRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.createChild(request, httpServletRequest);
    }

    @PatchMapping("/{childId}")
    public ChildDetailResponse updateChild(
            @PathVariable Long childId,
            @RequestBody UpdateChildRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.updateChild(childId, request, httpServletRequest);
    }

    @DeleteMapping("/{childId}")
    public ChildDetailResponse deactivateChild(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.deactivateChild(childId, httpServletRequest);
    }

    @PatchMapping("/{childId}/activate")
    public ChildDetailResponse activateChild(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.activateChild(childId, httpServletRequest);
    }

    @GetMapping("/{childId}/temporary-serial")
    public TemporarySerialResponse getTemporarySerial(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.getTemporarySerial(childId, httpServletRequest);
    }

    @PostMapping("/{childId}/temporary-serial")
    public TemporarySerialResponse issueTemporarySerial(
            @PathVariable Long childId,
            @RequestBody IssueTemporarySerialRequest request,
            HttpServletRequest httpServletRequest
    ) {
        return service.issueTemporarySerial(childId, request, httpServletRequest);
    }

    @DeleteMapping("/{childId}/temporary-serial")
    public DeleteTemporarySerialResponse deleteTemporarySerial(
            @PathVariable Long childId,
            HttpServletRequest httpServletRequest
    ) {
        return service.deleteTemporarySerial(childId, httpServletRequest);
    }
}
