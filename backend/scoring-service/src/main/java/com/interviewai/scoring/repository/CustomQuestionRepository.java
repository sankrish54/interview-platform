package com.interviewai.scoring.repository;

import com.interviewai.scoring.entity.CustomQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CustomQuestionRepository extends JpaRepository<CustomQuestion, Long> {

    /** Fetch all questions for a category (case-insensitive) */
    List<CustomQuestion> findByCategoryIgnoreCase(String category);

    /** Fetch by source PDF filename */
    List<CustomQuestion> findBySourceFile(String sourceFile);

    /** Random sample — used to mix into session plans */
    @Query(value = "SELECT * FROM custom_questions ORDER BY RANDOM() LIMIT :n", nativeQuery = true)
    List<CustomQuestion> findRandomN(int n);

    /** Random sample filtered by category */
    @Query(value = "SELECT * FROM custom_questions WHERE LOWER(category) = LOWER(:category) ORDER BY RANDOM() LIMIT :n", nativeQuery = true)
    List<CustomQuestion> findRandomNByCategory(String category, int n);

    /** All distinct source files uploaded */
    @Query("SELECT DISTINCT q.sourceFile FROM CustomQuestion q WHERE q.sourceFile IS NOT NULL ORDER BY q.sourceFile")
    List<String> findAllSourceFiles();

    long countBySourceFile(String sourceFile);
}
