package com.sprinthive.dto;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public class AppDtos {
    public record ProjectDto(Long id, String name, Long createdBy, Long managerId, List<Long> memberIds, String description) {}
    public record ProjectCreateRequest(String name, String description) {}
    public record BoardDto(Long id, Long projectId, String name) {}
    public record BoardCreateRequest(Long projectId, String name) {}
    public record TaskDto(Long id, Long boardId, Long projectId, String title, String description, String status, Long assignedTo, String priority, LocalDate dueDate) {}
    public record TaskCreateRequest(Long boardId, String title, String description, String status, Long assignedTo, String priority, LocalDate dueDate) {}
    public record TaskStatusRequest(String status) {}
    public record ConversationDto(Long id, String type) {}
    public record MessageDto(Long id, Long conversationId, Long senderId, String message, Instant createdAt) {}
    public record SendMessageRequest(Long conversationId, String message) {}
    public record NotificationDto(Long id, Long userId, String message, boolean readStatus, String type, Instant createdAt) {}
    public record NotificationCreateRequest(Long userId, String message, String type) {}
    public record InviteRequest(String name, String email, Long projectId) {}
    public record InviteResponse(boolean ok, String message) {}
    public record ProfileUpdateRequest(String name, String title, String department, String avatar) {}
    public record DashboardPayload(List<ProjectDto> projects, List<BoardDto> boards, List<TaskDto> tasks,
                                   List<ConversationDto> conversations, List<MessageDto> messages,
                                   List<NotificationDto> notifications, List<AuthDtos.UserResponse> users) {}
}
