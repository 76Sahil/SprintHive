package com.sprinthive.dto;

import com.sprinthive.model.Role;
import com.sprinthive.model.User;
import lombok.Builder;

public class AuthDtos {
    public record LoginRequest(String email, String password) {}
    public record SignupRequest(String name, String email, String password, String role) {}

    @Builder
    public record UserResponse(Long id, String name, String email, String role, String status, boolean forcePasswordChange,
                               String title, String department, String avatar) {
        public static UserResponse from(User user) {
            return UserResponse.builder()
                    .id(user.getId())
                    .name(user.getName())
                    .email(user.getEmail())
                    .role(user.getRole().name().toLowerCase())
                    .status(user.getStatus().name().toLowerCase())
                    .forcePasswordChange(user.isForcePasswordChange())
                    .title(user.getTitle())
                    .department(user.getDepartment())
                    .avatar(user.getAvatar())
                    .build();
        }
    }

    public record AuthResponse(boolean ok, String message, UserResponse user) {}

    public static Role normalizeRole(String role) {
        if (role == null) return Role.MEMBER;
        return switch (role.trim().toLowerCase()) {
            case "admin" -> Role.ADMIN;
            case "manager", "pm" -> Role.MANAGER;
            default -> Role.MEMBER;
        };
    }
}
