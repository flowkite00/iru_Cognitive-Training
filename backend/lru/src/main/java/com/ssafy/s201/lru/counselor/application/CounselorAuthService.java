package com.ssafy.s201.lru.counselor.application;

import com.ssafy.s201.lru.counselor.infrastructure.CounselorAuthRepository;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAuthRepository.AuthCounselorRow;
import com.ssafy.s201.lru.counselor.infrastructure.CounselorAuthRepository.CounselorRow;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.CheckEmailResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.CounselorSummary;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.LoginRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.LoginResponse;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.SignUpRequest;
import com.ssafy.s201.lru.counselor.presentation.dto.CounselorAuthDtos.SignUpResponse;
import com.ssafy.s201.lru.global.auth.AuthContext;
import com.ssafy.s201.lru.global.auth.AuthenticatedCounselor;
import com.ssafy.s201.lru.global.auth.JwtTokenProvider;
import com.ssafy.s201.lru.global.exception.BusinessException;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

@Service
public class CounselorAuthService {

    private static final int MIN_PASSWORD_LENGTH = 8;
    private static final Pattern EMAIL_PATTERN = Pattern.compile("^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$");
    private static final Pattern LETTER_PATTERN = Pattern.compile("[A-Za-z]");
    private static final Pattern DIGIT_PATTERN = Pattern.compile("\\d");
    private static final Pattern SPECIAL_CHARACTER_PATTERN = Pattern.compile("[^A-Za-z0-9]");

    private final CounselorAuthRepository repository;
    private final PasswordEncoder passwordEncoder;
    private final JwtTokenProvider jwtTokenProvider;

    public CounselorAuthService(
            CounselorAuthRepository repository,
            PasswordEncoder passwordEncoder,
            JwtTokenProvider jwtTokenProvider
    ) {
        this.repository = repository;
        this.passwordEncoder = passwordEncoder;
        this.jwtTokenProvider = jwtTokenProvider;
    }

    @Transactional
    public SignUpResponse signUp(SignUpRequest request) {
        validateSignUpRequest(request);

        String email = normalizeEmail(request.email());
        if (repository.existsByEmail(email)) {
            throw emailAlreadyExists();
        }

        String passwordHash = passwordEncoder.encode(request.password());
        CounselorRow counselor = repository.insert(email, passwordHash);

        return new SignUpResponse(
                counselor.counselorId(),
                counselor.email(),
                counselor.createdAt()
        );
    }

    @Transactional(readOnly = true)
    public LoginResponse login(LoginRequest request) {
        validateLoginRequest(request);

        String email = normalizeEmail(request.email());
        AuthCounselorRow counselor = repository.findAuthByEmail(email)
                .orElseThrow(this::invalidCredentials);

        if (!passwordEncoder.matches(request.password(), counselor.passwordHash())) {
            throw invalidCredentials();
        }

        return new LoginResponse(
                jwtTokenProvider.generateAccessToken(counselor.counselorId(), counselor.email()),
                "Bearer",
                toCounselorSummary(counselor)
        );
    }

    @Transactional(readOnly = true)
    public CounselorSummary me(HttpServletRequest request) {
        AuthenticatedCounselor authenticatedCounselor = currentCounselor(request);
        CounselorRow counselor = repository.findById(authenticatedCounselor.counselorId())
                .orElseThrow(this::unauthorized);
        return toCounselorSummary(counselor);
    }

    @Transactional(readOnly = true)
    public CheckEmailResponse checkEmail(String email) {
        validateEmail(email);

        boolean exists = repository.existsByEmail(normalizeEmail(email));
        return new CheckEmailResponse(!exists);
    }

    private void validateLoginRequest(LoginRequest request) {
        if (request == null) {
            throw validationError("body", "required");
        }
        validateEmail(request.email());
        if (isBlank(request.password())) {
            throw validationError("password", "required");
        }
    }

    private void validateSignUpRequest(SignUpRequest request) {
        if (request == null) {
            throw validationError("body", "required");
        }
        validateEmail(request.email());
        validatePassword(request.password());
    }

    private void validateEmail(String email) {
        if (isBlank(email)) {
            throw validationError("email", "required");
        }
        if (!EMAIL_PATTERN.matcher(email.trim()).matches()) {
            throw validationError("email", "invalid_format");
        }
    }

    private void validatePassword(String password) {
        if (isBlank(password)) {
            throw validationError("password", "required");
        }
        if (password.length() < MIN_PASSWORD_LENGTH) {
            throw validationError("password", "too_short");
        }
        if (!LETTER_PATTERN.matcher(password).find()) {
            throw validationError("password", "letter_required");
        }
        if (!DIGIT_PATTERN.matcher(password).find()) {
            throw validationError("password", "digit_required");
        }
        if (!SPECIAL_CHARACTER_PATTERN.matcher(password).find()) {
            throw validationError("password", "special_character_required");
        }
    }

    private String normalizeEmail(String email) {
        return email.trim().toLowerCase();
    }

    private boolean isBlank(String value) {
        return value == null || value.isBlank();
    }

    private BusinessException validationError(String field, String reason) {
        return new BusinessException(
                HttpStatus.BAD_REQUEST,
                "VALIDATION_ERROR",
                "Invalid request value.",
                List.of(Map.of("field", field, "reason", reason))
        );
    }

    private BusinessException emailAlreadyExists() {
        return new BusinessException(
                HttpStatus.CONFLICT,
                "COUNSELOR_EMAIL_ALREADY_EXISTS",
                "Counselor email already exists.",
                List.of(Map.of("field", "email", "reason", "already_exists"))
        );
    }

    private BusinessException invalidCredentials() {
        return new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "AUTH_INVALID_CREDENTIALS",
                "Invalid email or password.",
                List.of()
        );
    }

    private BusinessException unauthorized() {
        return new BusinessException(
                HttpStatus.UNAUTHORIZED,
                "AUTH_UNAUTHORIZED",
                "Authentication is required.",
                List.of()
        );
    }

    private AuthenticatedCounselor currentCounselor(HttpServletRequest request) {
        Object authenticatedCounselor = request.getAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE);
        if (authenticatedCounselor instanceof AuthenticatedCounselor value) {
            return value;
        }
        throw unauthorized();
    }

    private CounselorSummary toCounselorSummary(AuthCounselorRow counselor) {
        return new CounselorSummary(
                counselor.counselorId(),
                counselor.email(),
                counselor.createdAt()
        );
    }

    private CounselorSummary toCounselorSummary(CounselorRow counselor) {
        return new CounselorSummary(
                counselor.counselorId(),
                counselor.email(),
                counselor.createdAt()
        );
    }
}
