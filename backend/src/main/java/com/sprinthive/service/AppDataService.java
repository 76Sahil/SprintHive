package com.sprinthive.service;

import com.sprinthive.dto.AppDtos;
import com.sprinthive.dto.AuthDtos;
import com.sprinthive.model.*;
import com.sprinthive.repository.*;
import jakarta.persistence.EntityNotFoundException;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.util.List;

@Service
@RequiredArgsConstructor
public class AppDataService {
    private final ProjectRepository projectRepository;
    private final BoardRepository boardRepository;
    private final TaskRepository taskRepository;
    private final ConversationRepository conversationRepository;
    private final MessageRepository messageRepository;
    private final NotificationRepository notificationRepository;
    private final UserRepository userRepository;
    private final ProjectMemberRepository projectMemberRepository;

    public AppDtos.DashboardPayload dashboard(Long currentUserId) {
        var projects = projectRepository.findAll().stream()
                .map(p -> {
                    var members = projectMemberRepository.findByProjectId(p.getId()).stream().map(pm -> pm.getUser().getId()).toList();
                    return new AppDtos.ProjectDto(p.getId(), p.getName(), p.getCreatedBy().getId(), p.getCreatedBy().getId(), members, p.getDescription());
                }).toList();
        var boards = boardRepository.findAll().stream()
                .map(b -> new AppDtos.BoardDto(b.getId(), b.getProject().getId(), b.getName())).toList();
        var tasks = taskRepository.findAll().stream()
                .map(this::mapTask).toList();
        var conversations = conversationRepository.findAll().stream()
                .map(c -> new AppDtos.ConversationDto(c.getId(), c.getType().name())).toList();
        var messages = messageRepository.findAll().stream()
                .map(m -> new AppDtos.MessageDto(m.getId(), m.getConversation().getId(), m.getSender().getId(), m.getMessage(), m.getCreatedAt()))
                .toList();
        var notifications = notificationRepository.findByUserIdOrderByIdDesc(currentUserId).stream()
                .map(n -> new AppDtos.NotificationDto(n.getId(), n.getUser().getId(), n.getMessage(), n.isReadStatus(), n.getType(), n.getCreatedAt()))
                .toList();
        var users = userRepository.findAll().stream().map(AuthDtos.UserResponse::from).toList();
        return new AppDtos.DashboardPayload(projects, boards, tasks, conversations, messages, notifications, users);
    }

    public AppDtos.TaskDto createTask(AppDtos.TaskCreateRequest request) {
        Board board = boardRepository.findById(request.boardId()).orElseThrow(() -> new EntityNotFoundException("Board not found"));
        Task task = new Task();
        task.setBoard(board);
        task.setTitle(request.title());
        task.setDescription(request.description());
        task.setPriority(request.priority() == null ? "medium" : request.priority());
        task.setDueDate(request.dueDate());
        task.setStatus(parseStatus(request.status()));
        if (request.assignedTo() != null) {
            User user = userRepository.findById(request.assignedTo()).orElseThrow(() -> new EntityNotFoundException("Assignee not found"));
            task.setAssignedTo(user);
        }
        return mapTask(taskRepository.save(task));
    }

    public AppDtos.ProjectDto createProject(Long creatorId, AppDtos.ProjectCreateRequest req) {
        User creator = userRepository.findById(creatorId).orElseThrow(() -> new EntityNotFoundException("Creator not found"));
        Project p = new Project();
        p.setName(req.name());
        p.setDescription(req.description());
        p.setCreatedBy(creator);
        p = projectRepository.save(p);
        return new AppDtos.ProjectDto(p.getId(), p.getName(), creatorId, creatorId, List.of(), req.description());
    }

    public AppDtos.BoardDto createBoard(AppDtos.BoardCreateRequest req) {
        Project p = projectRepository.findById(req.projectId()).orElseThrow(() -> new EntityNotFoundException("Project not found"));
        Board b = new Board();
        b.setProject(p);
        b.setName(req.name());
        b = boardRepository.save(b);
        return new AppDtos.BoardDto(b.getId(), p.getId(), b.getName());
    }

    public AppDtos.TaskDto updateTaskStatus(Long id, String status) {
        Task task = taskRepository.findById(id).orElseThrow(() -> new EntityNotFoundException("Task not found"));
        task.setStatus(parseStatus(status));
        return mapTask(taskRepository.save(task));
    }

    public List<AppDtos.MessageDto> getConversationMessages(Long conversationId) {
        return messageRepository.findByConversationIdOrderByCreatedAtAsc(conversationId).stream()
                .map(m -> new AppDtos.MessageDto(m.getId(), m.getConversation().getId(), m.getSender().getId(), m.getMessage(), m.getCreatedAt()))
                .toList();
    }

    public AppDtos.MessageDto sendMessage(Long senderId, AppDtos.SendMessageRequest req) {
        Conversation c = conversationRepository.findById(req.conversationId()).orElseThrow(() -> new EntityNotFoundException("Conversation not found"));
        User sender = userRepository.findById(senderId).orElseThrow(() -> new EntityNotFoundException("Sender not found"));
        Message m = new Message();
        m.setConversation(c);
        m.setSender(sender);
        m.setMessage(req.message());
        Message saved = messageRepository.save(m);
        return new AppDtos.MessageDto(saved.getId(), c.getId(), sender.getId(), saved.getMessage(), saved.getCreatedAt());
    }

    public void markNotificationsRead(Long userId) {
        var notes = notificationRepository.findByUserIdOrderByIdDesc(userId);
        notes.forEach(n -> n.setReadStatus(true));
        notificationRepository.saveAll(notes);
    }

    public AuthDtos.UserResponse updateProfile(Long userId, AppDtos.ProfileUpdateRequest req) {
        User u = userRepository.findById(userId).orElseThrow(() -> new EntityNotFoundException("User not found"));
        if (req.name() != null && !req.name().isBlank()) u.setName(req.name().trim());
        u.setTitle(req.title() == null ? null : req.title().trim());
        u.setDepartment(req.department() == null ? null : req.department().trim());
        if (req.avatar() != null && !req.avatar().isBlank()) {
            u.setAvatar(req.avatar().trim().toUpperCase());
        }
        return AuthDtos.UserResponse.from(userRepository.save(u));
    }

    public void removeProjectMember(Long projectId, Long userId) {
        var pm = projectMemberRepository.findByProjectIdAndUserId(projectId, userId);
        pm.ifPresent(projectMemberRepository::delete);
    }

    public AppDtos.NotificationDto createNotification(AppDtos.NotificationCreateRequest req) {
        User u = userRepository.findById(req.userId()).orElseThrow(() -> new EntityNotFoundException("User not found"));
        Notification n = new Notification();
        n.setUser(u);
        n.setMessage(req.message());
        n.setType(req.type() == null ? "info" : req.type());
        n = notificationRepository.save(n);
        return new AppDtos.NotificationDto(n.getId(), u.getId(), n.getMessage(), n.isReadStatus(), n.getType(), n.getCreatedAt());
    }

    public AppDtos.TaskDto mapTask(Task t) {
        return new AppDtos.TaskDto(
                t.getId(),
                t.getBoard().getId(),
                t.getBoard().getProject().getId(),
                t.getTitle(),
                t.getDescription(),
                t.getStatus().name().toLowerCase(),
                t.getAssignedTo() == null ? null : t.getAssignedTo().getId(),
                t.getPriority(),
                t.getDueDate()
        );
    }

    private TaskStatus parseStatus(String status) {
        String s = status == null ? "todo" : status.trim().toLowerCase().replace("-", "");
        return switch (s) {
            case "inprogress" -> TaskStatus.INPROGRESS;
            case "review" -> TaskStatus.REVIEW;
            case "done", "completed" -> TaskStatus.DONE;
            default -> TaskStatus.TODO;
        };
    }
}
