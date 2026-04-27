package com.ssafy.s201.lru.v1_0_0.presentation;

import com.ssafy.s201.lru.v1_0_0.application.V1ChildService;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartChildSessionRequest;
import com.ssafy.s201.lru.v1_0_0.presentation.dto.V1StartChildSessionResponse;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/v1.0.0/children")
public class V1ChildController {

    private final V1ChildService childService;

    public V1ChildController(V1ChildService childService) {
        this.childService = childService;
    }

    @PostMapping
    public V1StartChildSessionResponse startChildSession(
            @RequestBody V1StartChildSessionRequest request
    ) {
        return childService.startChildSession(request);
    }
}
