package com.sprinthive.config;

import com.sprinthive.model.User;
import com.sprinthive.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Component;

import java.util.Arrays;
import java.util.Optional;

@Component
@RequiredArgsConstructor
public class AuthContext {
    private final JwtService jwtService;
    private final UserRepository userRepository;

    public Optional<User> currentUser(HttpServletRequest request) {
        if (request.getCookies() == null) return Optional.empty();
        Optional<Cookie> tokenCookie = Arrays.stream(request.getCookies())
                .filter(c -> "sprinthive_token".equals(c.getName()))
                .findFirst();
        if (tokenCookie.isEmpty()) return Optional.empty();
        try {
            Long userId = jwtService.parseUserId(tokenCookie.get().getValue());
            return userRepository.findById(userId);
        } catch (Exception ignored) {
            return Optional.empty();
        }
    }
}
