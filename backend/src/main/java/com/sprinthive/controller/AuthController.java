package com.sprinthive.controller;

import com.sprinthive.config.AuthContext;
import com.sprinthive.dto.AuthDtos;
import com.sprinthive.service.AuthService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api/auth")
@RequiredArgsConstructor
public class AuthController {
    private final AuthService authService;
    private final AuthContext authContext;

    @PostMapping("/signup")
    public ResponseEntity<AuthDtos.AuthResponse> signup(@RequestBody AuthDtos.SignupRequest request) {
        var response = authService.signup(request);
        return ResponseEntity.status(response.ok() ? 200 : 400).body(response);
    }

    @PostMapping("/login")
    public ResponseEntity<AuthDtos.AuthResponse> login(@RequestBody AuthDtos.LoginRequest request, HttpServletResponse servletResponse) {
        var response = authService.login(request, servletResponse);
        return ResponseEntity.status(response.ok() ? 200 : 401).body(response);
    }

    @PostMapping("/logout")
    public ResponseEntity<Void> logout(HttpServletResponse servletResponse) {
        authService.logout(servletResponse);
        return ResponseEntity.ok().build();
    }

    @GetMapping("/me")
    public ResponseEntity<AuthDtos.UserResponse> me(HttpServletRequest request) {
        return authContext.currentUser(request)
                .map(AuthDtos.UserResponse::from)
                .map(ResponseEntity::ok)
                .orElseGet(() -> ResponseEntity.status(401).build());
    }
}
