package com.interviewai.scoring.repository;

import com.interviewai.scoring.entity.Score;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.UUID;

public interface ScoreRepository extends JpaRepository<Score, UUID> {
    List<Score> findBySessionIdOrderByMetricAsc(UUID sessionId);

    @Query("SELECT SUM(s.value * s.weight) FROM Score s WHERE s.sessionId = :sessionId")
    Double computeTotalScore(UUID sessionId);
}
