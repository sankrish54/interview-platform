package com.interviewai.session.repository;

import com.interviewai.session.entity.Session;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface SessionRepository extends JpaRepository<Session, UUID> {
    Optional<Session> findByInterviewIdAndStatus(UUID interviewId, Session.Status status);
    Optional<Session> findFirstByInterviewIdOrderByStartedAtDesc(UUID interviewId);
}
