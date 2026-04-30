package com.sprinthive.service;

import com.sprinthive.dto.AppDtos;
import com.sprinthive.model.Invitation;
import com.sprinthive.model.Role;
import com.sprinthive.model.User;
import com.sprinthive.model.UserStatus;
import com.sprinthive.repository.InvitationRepository;
import com.sprinthive.repository.ProjectMemberRepository;
import com.sprinthive.repository.ProjectRepository;
import com.sprinthive.repository.UserRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class InviteService {
    private final UserRepository userRepository;
    private final InvitationRepository invitationRepository;
    private final PasswordEncoder passwordEncoder;
    private final JavaMailSender mailSender;
    private final ProjectRepository projectRepository;
    private final ProjectMemberRepository projectMemberRepository;

    public AppDtos.InviteResponse invite(AppDtos.InviteRequest request) {
        String email = request.email().trim().toLowerCase();
        if (userRepository.existsByEmailIgnoreCase(email)) {
            return new AppDtos.InviteResponse(false, "User already exists");
        }
        String password = randomPassword();
        User user = new User();
        user.setName(request.name().trim());
        user.setEmail(email);
        user.setPassword(passwordEncoder.encode(password));
        user.setRole(Role.MEMBER);
        user.setStatus(UserStatus.INVITED);
        user.setForcePasswordChange(true);
        user.setAvatar(initials(user.getName()));
        user = userRepository.save(user);
        final User savedUser = user;

        if (request.projectId() != null) {
            projectRepository.findById(request.projectId()).ifPresent(project -> {
                var pm = new com.sprinthive.model.ProjectMember();
                pm.setProject(project);
                pm.setUser(savedUser);
                projectMemberRepository.save(pm);
            });
        }

        Invitation invitation = new Invitation();
        invitation.setEmail(email);
        invitation.setToken(UUID.randomUUID().toString());
        invitation.setStatus("pending");
        invitationRepository.save(invitation);

        sendMail(email, request.name(), password);
        return new AppDtos.InviteResponse(true, "Invitation sent");
    }

    private void sendMail(String to, String name, String generatedPassword) {
        SimpleMailMessage mail = new SimpleMailMessage();
        mail.setTo(to);
        mail.setSubject("You're invited to SprintHive");
        mail.setText("Hello " + name + ",\n\n" +
                "Welcome to SprintHive.\n" +
                "Email: " + to + "\n" +
                "Temporary Password: " + generatedPassword + "\n" +
                "Login URL: http://localhost:5500/team-collab/login.html\n\n" +
                "Please change your password after first login.");
        mailSender.send(mail);
    }

    private String randomPassword() {
        return UUID.randomUUID().toString().replace("-", "").substring(0, 10) + "!";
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
}
