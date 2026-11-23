package com.interviewai.scoring.entity;

import jakarta.persistence.*;
import lombok.Data;
import org.hibernate.annotations.CreationTimestamp;

import java.time.LocalDateTime;

@Entity
@Table(name = "custom_questions", indexes = {
    @Index(name = "idx_cq_category",   columnList = "category"),
    @Index(name = "idx_cq_difficulty", columnList = "difficulty"),
    @Index(name = "idx_cq_source",     columnList = "source_file")
})
@Data
public class CustomQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String description;

    /** CODING | THEORY */
    @Column(nullable = false, length = 20)
    private String questionType = "THEORY";

    /** EASY | MEDIUM | HARD */
    @Column(nullable = false, length = 20)
    private String difficulty = "MEDIUM";

    /** CODING | DESIGN | JAVA | SPRING | KAFKA | MICROSERVICES | BEHAVIORAL | DSA | MIXED */
    @Column(nullable = false, length = 50)
    private String category = "GENERAL";

    /** Comma-separated tags, e.g. "spring,jpa,n+1" */
    @Column(length = 500)
    private String tags;

    /** Comma-separated hints */
    @Column(columnDefinition = "TEXT")
    private String hints;

    /** Model answer used for AI candidate answer evaluation */
    @Column(columnDefinition = "TEXT")
    private String answer;

    /** Original PDF filename this question came from */
    @Column(name = "source_file", length = 300)
    private String sourceFile;

    @CreationTimestamp
    @Column(name = "created_at", updatable = false)
    private LocalDateTime createdAt;
}
