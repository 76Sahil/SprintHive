package com.sprinthive.config;

import com.sprinthive.model.Role;
import com.sprinthive.model.User;
import com.sprinthive.repository.UserRepository;
import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import lombok.RequiredArgsConstructor;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.util.List;

@Configuration
@RequiredArgsConstructor
public class SecurityConfig {
    private final JwtService jwtService;
    private final UserRepository userRepository;

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .csrf(csrf -> csrf.disable())
                .cors(cors -> {})
                .authorizeHttpRequests(auth -> auth
                        .requestMatchers("/api/auth/**", "/oauth2/**", "/login/**").permitAll()
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()
                        .anyRequest().permitAll())
                .oauth2Login(oauth -> oauth.successHandler(this::onOAuthSuccess))
                .formLogin(form -> form.disable())
                .httpBasic(basic -> basic.disable());
        return http.build();
    }

    private void onOAuthSuccess(HttpServletRequest request, HttpServletResponse response, org.springframework.security.core.Authentication authentication) throws java.io.IOException {
        var oauth = (org.springframework.security.oauth2.core.user.OAuth2User) authentication.getPrincipal();
        String email = oauth.getAttribute("email");
        String name = oauth.getAttribute("name");
        if (email == null || email.isBlank()) {
            response.sendRedirect("http://localhost:5500/team-collab/login.html?error=oauth_email_missing");
            return;
        }

        User user = userRepository.findByEmailIgnoreCase(email).orElseGet(() -> {
            User u = new User();
            u.setEmail(email.toLowerCase());
            u.setName(name == null || name.isBlank() ? "Google User" : name);
            u.setPassword(new BCryptPasswordEncoder().encode("oauth2_user"));
            u.setRole("admin@gmail.com".equalsIgnoreCase(email) ? Role.ADMIN : Role.MEMBER);
            u.setStatus(com.sprinthive.model.UserStatus.ACTIVE);
            if (u.getName() != null && !u.getName().isBlank()) {
                String[] parts = u.getName().trim().split("\\s+");
                String initials = parts[0].substring(0, 1).toUpperCase() + (parts.length > 1 ? parts[1].substring(0, 1).toUpperCase() : "");
                u.setAvatar(initials);
            } else {
                u.setAvatar("GU");
            }
            return userRepository.save(u);
        });

        String jwt = jwtService.generate(user);
        Cookie cookie = new Cookie("sprinthive_token", jwt);
        cookie.setHttpOnly(true);
        cookie.setPath("/");
        cookie.setMaxAge(60 * 60 * 24);
        response.addCookie(cookie);
        response.sendRedirect("http://localhost:5500/team-collab/dashboard.html");
    }

    @Bean
    public PasswordEncoder passwordEncoder() {
        return new BCryptPasswordEncoder();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOrigins(List.of("http://localhost:5500", "http://127.0.0.1:5500"));
        config.setAllowCredentials(true);
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
