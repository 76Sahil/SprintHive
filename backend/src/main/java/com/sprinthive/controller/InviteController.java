package com.sprinthive.controller;

import com.sprinthive.config.AuthContext;
import com.sprinthive.dto.AppDtos;
import com.sprinthive.model.Role;
import com.sprinthive.service.InviteService;
import jakarta.servlet.http.HttpServletRequest;
import lombok.RequiredArgsConstructor;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

@RestController
@RequestMapping("/api")
@RequiredArgsConstructor
public class InviteController {
    private final InviteService inviteService;
    private final AuthContext authContext;

    @PostMapping("/invite")
    public ResponseEntity<AppDtos.InviteResponse> invite(@RequestBody AppDtos.InviteRequest request, HttpServletRequest servletRequest) {
        var userOpt = authContext.currentUser(servletRequest);
        if (userOpt.isEmpty()) return ResponseEntity.status(401).body(new AppDtos.InviteResponse(false, "Unauthorized"));
        if (!(userOpt.get().getRole() == Role.MANAGER || userOpt.get().getRole() == Role.ADMIN)) {
            return ResponseEntity.status(403).body(new AppDtos.InviteResponse(false, "Only manager/admin can invite"));
        }
        var response = inviteService.invite(request);
        return ResponseEntity.status(response.ok() ? 200 : 400).body(response);
    }
}
