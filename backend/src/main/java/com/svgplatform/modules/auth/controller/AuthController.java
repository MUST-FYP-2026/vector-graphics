package com.svgplatform.modules.auth.controller;

import com.svgplatform.common.annotation.RateLimit;
import com.svgplatform.common.response.ApiResponse;
import com.svgplatform.modules.auth.dto.LoginRequest;
import com.svgplatform.modules.auth.dto.LoginResponse;
import com.svgplatform.modules.auth.dto.RegisterRequest;
import com.svgplatform.modules.auth.service.AuthService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {

    private final AuthService authService;

    @RateLimit(dimension = RateLimit.Dimension.IP, key = "register", limit = 10, windowSeconds = 60)
    @PostMapping("/register")
    public ApiResponse<LoginResponse> register(@Valid @RequestBody RegisterRequest req) {
        return ApiResponse.success(authService.register(req));
    }

    @RateLimit(dimension = RateLimit.Dimension.IP, key = "login", limit = 15, windowSeconds = 60)
    @PostMapping("/login")
    public ApiResponse<LoginResponse> login(@Valid @RequestBody LoginRequest req) {
        return ApiResponse.success(authService.login(req));
    }
}
