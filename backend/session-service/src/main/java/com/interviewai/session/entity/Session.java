package com.interviewai.session.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "sessions")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Session {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "interview_id", nullable = false)
    private UUID interviewId;

    @Column(name = "candidate_id", nullable = false)
    private UUID candidateId;

    @Column(name = "interviewer_id")
    private UUID interviewerId;

    @Enumerated(EnumType.STRING)
    @Builder.Default
    private Status status = Status.ACTIVE;

    @Column(name = "jitsi_room")   // nullable in schema — Session can exist before room is assigned
    private String jitsiRoom;

    @Column(name = "code_snapshot", columnDefinition = "TEXT")
    private String codeSnapshot;

    @Column(name = "language")
    @Builder.Default
    private String language = "java";

    @CreationTimestamp
    @Column(name = "started_at", updatable = false)
    private Instant startedAt;

    @Column(name = "ended_at")
    private Instant endedAt;

    public enum Status { ACTIVE, COMPLETED, ABANDONED }
}
