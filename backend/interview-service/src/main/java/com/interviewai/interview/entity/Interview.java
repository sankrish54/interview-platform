package com.interviewai.interview.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;
import org.hibernate.annotations.UpdateTimestamp;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "interviews")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Interview {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "candidate_id", nullable = false)
    private UUID candidateId;

    @Column(name = "interviewer_id")
    private UUID interviewerId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private Mode mode = Mode.AI;

    @Enumerated(EnumType.STRING)
    @Column(name = "\"type\"", nullable = false)  // 'type' is a PostgreSQL reserved word — must be quoted
    @Builder.Default
    private InterviewType type = InterviewType.CODING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    @Builder.Default
    private Status status = Status.SCHEDULED;

    @Column(name = "time_limit_min", nullable = false)
    @Builder.Default
    private Integer timeLimitMin = 45;

    @Column(name = "scheduled_at")
    private Instant scheduledAt;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    @UpdateTimestamp
    @Column(name = "updated_at")
    private Instant updatedAt;

    public enum Mode     { AI, PEER }
    public enum InterviewType { CODING, DESIGN, MIXED }
    public enum Status   { SCHEDULED, IN_PROGRESS, COMPLETED, CANCELLED }
}
