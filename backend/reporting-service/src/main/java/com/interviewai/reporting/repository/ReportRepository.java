package com.interviewai.reporting.repository;

import com.interviewai.reporting.entity.Report;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ReportRepository extends JpaRepository<Report, UUID> {
    Optional<Report> findBySessionId(UUID sessionId);

    /** Preferred: paginated to avoid OOM on users with many interviews */
    Page<Report> findByCandidateIdOrderByCreatedAtDesc(UUID candidateId, Pageable pageable);

    /** Kept for backward compat — limit usage to small result sets */
    List<Report> findTop50ByCandidateIdOrderByCreatedAtDesc(UUID candidateId);
}
