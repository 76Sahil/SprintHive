package com.sprinthive.config;

import com.sprinthive.model.*;
import com.sprinthive.repository.*;
import lombok.RequiredArgsConstructor;
import org.springframework.boot.CommandLineRunner;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Component;

@Component
@RequiredArgsConstructor
public class DataSeeder implements CommandLineRunner {
    private final UserRepository userRepository;
    private final ProjectRepository projectRepository;
    private final BoardRepository boardRepository;
    private final TaskRepository taskRepository;
    private final ConversationRepository conversationRepository;
    private final PasswordEncoder passwordEncoder;
    private final ProjectMemberRepository projectMemberRepository;
    private final NotificationRepository notificationRepository;

    @Override
    public void run(String... args) {
        if (userRepository.count() > 0) return;

        User admin = new User();
        admin.setName("Admin");
        admin.setEmail("admin@gmail.com");
        admin.setPassword(passwordEncoder.encode("admin123"));
        admin.setRole(Role.ADMIN);
        admin.setStatus(UserStatus.ACTIVE);
        admin.setAvatar("AD");
        admin.setTitle("Administrator");
        admin = userRepository.save(admin);

        User manager = new User();
        manager.setName("Project Manager");
        manager.setEmail("pm@gmail.com");
        manager.setPassword(passwordEncoder.encode("1234"));
        manager.setRole(Role.MANAGER);
        manager.setStatus(UserStatus.ACTIVE);
        manager.setAvatar("PM");
        manager.setTitle("Project Manager");
        manager = userRepository.save(manager);

        User member = new User();
        member.setName("Frontend Developer");
        member.setEmail("tm1@gmail.com");
        member.setPassword(passwordEncoder.encode("4567"));
        member.setRole(Role.MEMBER);
        member.setStatus(UserStatus.ACTIVE);
        member.setAvatar("FD");
        member.setTitle("Frontend Developer");
        member = userRepository.save(member);

        Project project = new Project();
        project.setName("SprintHive Website Launch");
        project.setDescription("Launch and manage SprintHive team collaboration platform.");
        project.setCreatedBy(manager);
        project = projectRepository.save(project);

        Board board = new Board();
        board.setProject(project);
        board.setName("Sprint Board");
        board = boardRepository.save(board);

        Task t = new Task();
        t.setBoard(board);
        t.setTitle("Wireframe homepage");
        t.setDescription("Create hero and navigation sections");
        t.setStatus(TaskStatus.TODO);
        t.setAssignedTo(member);
        t.setPriority("high");
        taskRepository.save(t);

        ProjectMember pm = new ProjectMember();
        pm.setProject(project);
        pm.setUser(member);
        projectMemberRepository.save(pm);

        Conversation group = new Conversation();
        group.setType(ConversationType.GROUP);
        conversationRepository.save(group);

        Notification n = new Notification();
        n.setUser(member);
        n.setMessage("Welcome to SprintHive");
        n.setType("info");
        notificationRepository.save(n);
    }
}
