package com.interviewai.scoring.entity;

import jakarta.persistence.*;
import lombok.*;
import org.hibernate.annotations.CreationTimestamp;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "scores")
@Getter @Setter @NoArgsConstructor @AllArgsConstructor @Builder
public class Score {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "session_id", nullable = false)
    private UUID sessionId;

    @Column(nullable = false)
    private String metric;

    @Column(nullable = false)
    private double value;

    @Column(name = "max_value", nullable = false)
    @Builder.Default
    private double maxValue = 100.0;

    @Column(nullable = false)
    private double weight;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private Instant createdAt;

    /** Factory method for cleaner construction */
    public static Score of(UUID sessionId, String metric, double value, double weight, String notes) {
        return Score.builder()
            .sessionId(sessionId)
            .metric(metric)
            .value(Math.min(100.0, Math.max(0.0, value)))
            .maxValue(100.0)
            .weight(weight)
            .notes(notes)
            .build();
    }
}
