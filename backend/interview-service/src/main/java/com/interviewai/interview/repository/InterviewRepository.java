package com.interviewai.interview.repository;

import com.interviewai.interview.entity.Interview;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface InterviewRepository extends JpaRepository<Interview, UUID> {
    Page<Interview> findByCandidateIdOrderByCreatedAtDesc(UUID candidateId, Pageable pageable);
    long countByCandidateIdAndStatus(UUID candidateId, Interview.Status status);
}
