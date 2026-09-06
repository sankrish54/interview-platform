package com.interviewai.reporting.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;

import java.util.List;
import java.util.UUID;

public class ReportDtos {

    public record ScoreEntry(
        @NotNull String metric,
        double value,
        double weight
    ) {}

    public record GenerateReportRequest(
        @NotNull UUID sessionId,
        @NotNull UUID candidateId,
        @NotEmpty List<ScoreEntry> scores,
        String summary,
        List<String> recommendations
    ) {}

    public record DashboardStatsResponse(
        int totalInterviews,
        int completedInterviews,
        double averageScore,
        double improvementPercent,
        int streakDays
    ) {}

    public record ApiResponse<T>(boolean success, String message, T data) {
        public static <T> ApiResponse<T> ok(T data)                 { return new ApiResponse<>(true,  "OK",  data); }
        public static <T> ApiResponse<T> ok(String msg, T data)     { return new ApiResponse<>(true,  msg,  data); }
        public static <T> ApiResponse<T> error(String message)      { return new ApiResponse<>(false, message, null); }
    }
}
