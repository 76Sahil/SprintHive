package com.sprinthive.controller;

import com.sprinthive.config.AuthContext;
import com.sprinthive.dto.AppDtos;
import com.sprinthive.service.AppDataService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class AppController {
    private final AppDataService appDataService;
    private final AuthContext authContext;

    @GetMapping("/dashboard")
    public ResponseEntity<AppDtos.DashboardPayload> dashboard(HttpServletRequest request) {
        var userOpt = authContext.currentUser(request);
        if (userOpt.isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.dashboard(userOpt.get().getId()));
    }

    @PostMapping("/tasks")
    public ResponseEntity<AppDtos.TaskDto> createTask(@RequestBody AppDtos.TaskCreateRequest request, HttpServletRequest servletRequest) {
        if (authContext.currentUser(servletRequest).isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.createTask(request));
    }

    @PostMapping("/projects")
    public ResponseEntity<?> createProject(@RequestBody AppDtos.ProjectCreateRequest request, HttpServletRequest servletRequest) {
        var user = authContext.currentUser(servletRequest);
        if (user.isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.createProject(user.get().getId(), request));
    }

    @PostMapping("/boards")
    public ResponseEntity<?> createBoard(@RequestBody AppDtos.BoardCreateRequest request, HttpServletRequest servletRequest) {
        if (authContext.currentUser(servletRequest).isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.createBoard(request));
    }

    @PutMapping("/tasks/{id}/status")
    public ResponseEntity<AppDtos.TaskDto> updateTaskStatus(@PathVariable Long id, @RequestBody AppDtos.TaskStatusRequest request, HttpServletRequest servletRequest) {
        if (authContext.currentUser(servletRequest).isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.updateTaskStatus(id, request.status()));
    }

    @GetMapping("/chat/{conversationId}")
    public ResponseEntity<?> getChat(@PathVariable Long conversationId, HttpServletRequest request) {
        if (authContext.currentUser(request).isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.getConversationMessages(conversationId));
    }

    @PostMapping("/chat/send")
    public ResponseEntity<?> sendChat(@RequestBody AppDtos.SendMessageRequest req, HttpServletRequest request) {
        var user = authContext.currentUser(request);
        if (user.isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.sendMessage(user.get().getId(), req));
    }

    @PutMapping("/notifications/read-all")
    public ResponseEntity<?> markRead(HttpServletRequest request) {
        var user = authContext.currentUser(request);
        if (user.isEmpty()) return ResponseEntity.status(401).build();
        appDataService.markNotificationsRead(user.get().getId());
        return ResponseEntity.ok().build();
    }

    @PutMapping("/profile")
    public ResponseEntity<?> updateProfile(@RequestBody AppDtos.ProfileUpdateRequest req, HttpServletRequest request) {
        var user = authContext.currentUser(request);
        if (user.isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.updateProfile(user.get().getId(), req));
    }

    @DeleteMapping("/projects/{projectId}/members/{userId}")
    public ResponseEntity<?> removeMember(@PathVariable Long projectId, @PathVariable Long userId, HttpServletRequest request) {
        if (authContext.currentUser(request).isEmpty()) return ResponseEntity.status(401).build();
        appDataService.removeProjectMember(projectId, userId);
        return ResponseEntity.ok().build();
    }

    @PostMapping("/notifications")
    public ResponseEntity<?> createNotification(@RequestBody AppDtos.NotificationCreateRequest req, HttpServletRequest request) {
        if (authContext.currentUser(request).isEmpty()) return ResponseEntity.status(401).build();
        return ResponseEntity.ok(appDataService.createNotification(req));
    }
}
