package com.ssafy.s201.lru.global.auth;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ssafy.s201.lru.global.response.ApiError;
import com.ssafy.s201.lru.global.response.ApiErrorResponse;
import io.jsonwebtoken.JwtException;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import java.io.IOException;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

@Component
public class JwtAuthenticationFilter extends OncePerRequestFilter {

    private static final String BEARER_PREFIX = "Bearer ";

    private final JwtTokenProvider jwtTokenProvider;
    private final ObjectMapper objectMapper;

    public JwtAuthenticationFilter(
            JwtTokenProvider jwtTokenProvider,
            ObjectMapper objectMapper
    ) {
        this.jwtTokenProvider = jwtTokenProvider;
        this.objectMapper = objectMapper;
    }

    @Override
    protected void doFilterInternal(
            HttpServletRequest request,
            HttpServletResponse response,
            FilterChain filterChain
    ) throws ServletException, IOException {
        String authorization = request.getHeader(HttpHeaders.AUTHORIZATION);
        boolean requiresAuthentication = requiresAuthentication(request);

        if (authorization == null || authorization.isBlank()) {
            if (requiresAuthentication) {
                writeUnauthorized(response);
                return;
            }
            filterChain.doFilter(request, response);
            return;
        }

        if (!authorization.startsWith(BEARER_PREFIX)) {
            writeUnauthorized(response);
            return;
        }

        try {
            AuthenticatedCounselor authenticatedCounselor = jwtTokenProvider.parseAccessToken(
                    authorization.substring(BEARER_PREFIX.length()).trim()
            );
            request.setAttribute(AuthContext.AUTHENTICATED_COUNSELOR_ATTRIBUTE, authenticatedCounselor);
            filterChain.doFilter(request, response);
        } catch (JwtException | IllegalArgumentException exception) {
            writeUnauthorized(response);
        }
    }

    private boolean requiresAuthentication(HttpServletRequest request) {
        String servletPath = request.getServletPath();
        return "/auth/me".equals(servletPath)
                || servletPath.startsWith("/children")
                || servletPath.startsWith("/counselor");
    }

    private void writeUnauthorized(HttpServletResponse response) throws IOException {
        response.setStatus(HttpStatus.UNAUTHORIZED.value());
        response.setContentType(MediaType.APPLICATION_JSON_VALUE);
        response.setCharacterEncoding("UTF-8");
        objectMapper.writeValue(
                response.getWriter(),
                ApiErrorResponse.of(ApiError.of(
                        "AUTH_UNAUTHORIZED",
                        "Authentication is required.",
                        null
                ))
        );
    }
}
