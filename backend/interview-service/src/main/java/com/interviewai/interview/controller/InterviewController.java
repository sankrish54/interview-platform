package com.interviewai.interview.controller;

import com.interviewai.interview.dto.InterviewDtos.*;
import com.interviewai.interview.service.InterviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

@RestController
@RequestMapping("/interviews")
@RequiredArgsConstructor
public class InterviewController {

    private final InterviewService interviewService;

    /** Create a new interview session for the authenticated candidate */
    @PostMapping
    public ResponseEntity<ApiResponse<InterviewResponse>> create(
        @AuthenticationPrincipal String candidateId,
        @Valid @RequestBody CreateInterviewRequest req
    ) {
        InterviewResponse resp = interviewService.create(UUID.fromString(candidateId), req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(resp));
    }

    /** List all interviews for the authenticated candidate (paginated) */
    @GetMapping
    public ResponseEntity<Page<InterviewResponse>> list(
        @AuthenticationPrincipal String candidateId,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        Page<InterviewResponse> resp = interviewService.listByCandidateId(
            UUID.fromString(candidateId), PageRequest.of(page, size)
        );
        return ResponseEntity.ok(resp);
    }

    /** Get a single interview by ID */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<InterviewResponse>> getOne(
        @PathVariable UUID id
    ) {
        return ResponseEntity.ok(ApiResponse.ok(interviewService.getById(id)));
    }

    /** Join an interview (sets status to IN_PROGRESS, creates session via session-service) */
    @PutMapping("/{id}/join")
    public ResponseEntity<ApiResponse<SessionResponse>> join(
        @PathVariable UUID id,
        @AuthenticationPrincipal String userId,
        @RequestBody JoinRequest req,
        HttpServletRequest httpRequest
    ) {
        // Forward the JWT so session-service can authenticate the call
        String authHeader = httpRequest.getHeader("Authorization");
        String bearerToken = (authHeader != null && authHeader.startsWith("Bearer "))
            ? authHeader.substring(7) : "";
        SessionResponse session = interviewService.join(id, UUID.fromString(userId), req.role(), bearerToken);
        return ResponseEntity.ok(ApiResponse.ok(session));
    }

    /** Cancel an interview */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancel(@PathVariable UUID id) {
        interviewService.cancel(id);
        return ResponseEntity.noContent().build();
    }
}
