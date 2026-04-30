package com.sprinthive.service;

import com.sprinthive.config.JwtService;
import com.sprinthive.dto.AuthDtos;
import com.sprinthive.model.Role;
import com.sprinthive.model.User;
import com.sprinthive.model.UserStatus;
import com.sprinthive.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

@Service
@RequiredArgsConstructor
public class AuthService {
    private final UserRepository userRepository;
    private final PasswordEncoder passwordEncoder;
    private final JwtService jwtService;

    public AuthDtos.AuthResponse signup(AuthDtos.SignupRequest request) {
        String email = request.email().toLowerCase().trim();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return new AuthDtos.AuthResponse(false, "Email already exists", null);
        }
        Role role = AuthDtos.normalizeRole(request.role());
        if ("admin@gmail.com".equalsIgnoreCase(email)) {
            role = Role.ADMIN;
        } else if (role == Role.ADMIN) {
            return new AuthDtos.AuthResponse(false, "Only admin@gmail.com can be admin", null);
        }
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(request.password()));
        user.setRole(role);
        user.setStatus(UserStatus.ACTIVE);
        user.setAvatar(initials(user.getName()));
        User saved = userRepository.save(user);
        return new AuthDtos.AuthResponse(true, "Signup successful", AuthDtos.UserResponse.from(saved));
    }

    public AuthDtos.AuthResponse login(AuthDtos.LoginRequest request, HttpServletResponse response) {
        var userOpt = userRepository.findByEmailIgnoreCase(request.email().toLowerCase().trim());
        if (userOpt.isEmpty()) return new AuthDtos.AuthResponse(false, "Invalid credentials", null);
        User user = userOpt.get();
        if (!passwordEncoder.matches(request.password(), user.getPassword())) {
            return new AuthDtos.AuthResponse(false, "Invalid credentials", null);
        }
        if (user.getStatus() == UserStatus.INVITED) {
            user.setStatus(UserStatus.ACTIVE);
            userRepository.save(user);
        }
        String token = jwtService.generate(user);
        Cookie cookie = new Cookie("sprinthive_token", token);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(60 * 60 * 24);
        response.addCookie(cookie);
        return new AuthDtos.AuthResponse(true, "Login successful", AuthDtos.UserResponse.from(user));
    }

    private String initials(String name) {
        if (name == null || name.isBlank()) return "U";
        String[] parts = name.trim().split("\\s+");
        StringBuilder sb = new StringBuilder();
        for (String p : parts) {
            if (!p.isBlank()) sb.append(Character.toUpperCase(p.charAt(0)));
            if (sb.length() >= 2) break;
        }
        return sb.isEmpty() ? "U" : sb.toString();
    }

    public void logout(HttpServletResponse response) {
        Cookie cookie = new Cookie("sprinthive_token", "");
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(0);
        response.addCookie(cookie);
    }
}
