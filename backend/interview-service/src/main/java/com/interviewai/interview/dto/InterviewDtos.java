package com.interviewai.interview.dto;

import com.interviewai.interview.entity.Interview;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.time.Instant;
import java.util.UUID;

public class InterviewDtos {

    public record CreateInterviewRequest(
        @NotNull Interview.Mode mode,
        @NotNull Interview.InterviewType type,
        @Min(15) @Max(120) Integer timeLimitMin,
        Instant scheduledAt
    ) {}

    public record JoinRequest(String role) {}

    public record InterviewResponse(
        UUID id,
        UUID candidateId,
        UUID interviewerId,
        String mode,
        String type,
        String status,
        int timeLimitMin,
        Instant scheduledAt,
        Instant createdAt
    ) {}

    public record SessionResponse(
        UUID sessionId,
        UUID interviewId,
        String jitsiRoom,
        String wsEndpoint,
        Instant startedAt
    ) {}

    public record ApiResponse<T>(boolean success, String message, T data) {
        public static <T> ApiResponse<T> ok(T data)                   { return new ApiResponse<>(true,  "OK",      data); }
        public static <T> ApiResponse<T> ok(String msg, T data)       { return new ApiResponse<>(true,  msg,       data); }
        public static <T> ApiResponse<T> error(String message)        { return new ApiResponse<>(false, message,  null); }
    }
}
