package com.interviewai.reporting.repository;

import com.interviewai.reporting.entity.Report;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReportRepository extends JpaRepository<Report, UUID> {
    Optional<Report> findBySessionId(UUID sessionId);

    @Query(value = "SELECT r.* FROM reports r JOIN sessions s ON r.session_id = s.id WHERE s.interview_id = :interviewId ORDER BY r.created_at DESC LIMIT 1", nativeQuery = true)
    Optional<Report> findByInterviewId(@Param("interviewId") UUID interviewId);

    /** Preferred: paginated to avoid OOM on users with many interviews */
    Page<Report> findByCandidateIdOrderByCreatedAtDesc(UUID candidateId, Pageable pageable);

    /** Kept for backward compat — limit usage to small result sets */
    List<Report> findTop50ByCandidateIdOrderByCreatedAtDesc(UUID candidateId);
}
