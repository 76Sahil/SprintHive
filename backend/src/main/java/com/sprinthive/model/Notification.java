package com.sprinthive.model;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.Setter;

import java.time.Instant;

@Getter
@Setter
@Entity
@Table(name = "notifications")
public class Notification {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String message;

    @Column(name = "read_status", nullable = false)
    private boolean readStatus = false;

    @Column(nullable = false)
    private String type = "info";

    @Column(nullable = false)
    private Instant createdAt = Instant.now();
}
