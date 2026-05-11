package com.ssafy.s201.lru.counselor.presentation;

import com.ssafy.s201.lru.counselor.application.CounselorAuthService;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.CheckEmailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.LoginRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.LoginResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.CounselorSummary;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.SignUpRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.SignUpResponse;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/auth")
public class CounselorAuthController {

    private final CounselorAuthService service;

    public CounselorAuthController(CounselorAuthService service) {
        this.service = service;
    }

    @PostMapping("/sign-up")
    public SignUpResponse signUp(@RequestBody SignUpRequest request) {
        return service.signUp(request);
    }

    @PostMapping("/login")
    public LoginResponse login(@RequestBody LoginRequest request) {
        return service.login(request);
    }

    @GetMapping("/me")
    public CounselorSummary me(HttpServletRequest request) {
        return service.me(request);
    }

    @GetMapping("/check-email")
    public CheckEmailResponse checkEmail(@RequestParam String email) {
        return service.checkEmail(email);
    }
}
