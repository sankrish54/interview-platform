package com.interviewai.interview.controller;

import com.interviewai.interview.dto.InterviewDtos.*;
import com.interviewai.interview.service.InterviewService;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.web.bind.annotation.*;

import jakarta.servlet.http.HttpServletRequest;
import java.util.UUID;

@RestController
@RequestMapping("/interviews")
@RequiredArgsConstructor
public class InterviewController {

    private final InterviewService interviewService;

    /** Create a new interview session — requires ADMIN or CANDIDATE role */
    @PostMapping
    @PreAuthorize("hasRole('ADMIN') or hasRole('CANDIDATE')")
    public ResponseEntity<ApiResponse<InterviewResponse>> create(
        @Valid @RequestBody CreateInterviewRequest req
    ) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        InterviewResponse resp = interviewService.create(UUID.fromString(userId), req);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.ok(resp));
    }

    /** List all interviews for the authenticated candidate (paginated) */
    @GetMapping
    public ResponseEntity<Page<InterviewResponse>> list(
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "10") int size
    ) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        Page<InterviewResponse> resp = interviewService.listByCandidateId(
            UUID.fromString(userId), PageRequest.of(page, size)
        );
        return ResponseEntity.ok(resp);
    }

    /** Get a single interview by ID — owner or ADMIN only */
    @GetMapping("/{id}")
    public ResponseEntity<ApiResponse<InterviewResponse>> getOne(
        @PathVariable UUID id
    ) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String userId = auth.getName();
        boolean isAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        InterviewResponse interview = interviewService.getById(id);

        if (!isAdmin && !interview.candidateId().toString().equals(userId)) {
            throw new AccessDeniedException("Access denied: you do not own this interview");
        }
        return ResponseEntity.ok(ApiResponse.ok(interview));
    }

    /** Join an interview (sets status to IN_PROGRESS, creates session via session-service) */
    @RequestMapping(value = "/{id}/join", method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<ApiResponse<SessionResponse>> join(
        @PathVariable UUID id,
        @RequestBody JoinRequest req,
        HttpServletRequest httpRequest
    ) {
        String userId = SecurityContextHolder.getContext().getAuthentication().getName();
        // Forward the JWT so session-service can authenticate the call
        String authHeader = httpRequest.getHeader("Authorization");
        String bearerToken = (authHeader != null && authHeader.startsWith("Bearer "))
            ? authHeader.substring(7) : "";
        SessionResponse session = interviewService.join(id, UUID.fromString(userId), req.role(), bearerToken);
        return ResponseEntity.ok(ApiResponse.ok(session));
    }

    /** Mark interview as completed — owner or ADMIN only */
    @RequestMapping(value = "/{id}/complete", method = {RequestMethod.PUT, RequestMethod.POST})
    public ResponseEntity<ApiResponse<InterviewResponse>> complete(@PathVariable UUID id) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String userId = auth.getName();
        boolean isAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));

        InterviewResponse interview = interviewService.getById(id);
        if (!isAdmin && !interview.candidateId().toString().equals(userId)) {
            throw new AccessDeniedException("Access denied: you do not own this interview");
        }
        return ResponseEntity.ok(ApiResponse.ok(interviewService.complete(id)));
    }

    /** Cancel an interview — owner or ADMIN only */
    @DeleteMapping("/{id}")
    public ResponseEntity<Void> cancel(@PathVariable UUID id) {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        String userId = auth.getName();
        boolean isAdmin = auth.getAuthorities().stream()
            .anyMatch(a -> a.getAuthority().equals("ROLE_ADMIN"));
        InterviewResponse interview = interviewService.getById(id);

        if (!isAdmin && !interview.candidateId().toString().equals(userId)) {
            throw new AccessDeniedException("Access denied: you do not own this interview");
        }
        interviewService.cancel(id);
        return ResponseEntity.noContent().build();
    }
}
