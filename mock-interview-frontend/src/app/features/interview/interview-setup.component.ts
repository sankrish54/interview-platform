import { Component, signal } from '@angular/core';
import { RouterLink, Router } from '@angular/router';
import { InterviewService } from '../../core/services/interview.service';
import { InterviewMode, InterviewType } from '../../core/models';
// Extended type — JAVA_BACKEND is frontend-only session type handled by question plan
type ExtendedInterviewType = InterviewType | 'JAVA_BACKEND';

export type ExperienceLevel = 'FRESHER' | 'JUNIOR' | 'MID' | 'SENIOR' | 'LEAD';

@Component({
  selector: 'app-interview-setup',
  standalone: true,
  imports: [RouterLink],
  templateUrl: './interview-setup.component.html',
  styleUrl: './interview-setup.component.css'
})
export class InterviewSetupComponent {
  mode            = signal<InterviewMode>('AI');
  type            = signal<ExtendedInterviewType>('CODING');
  timeLimitMin    = signal(45);
  experienceLevel = signal<ExperienceLevel>('MID');
  loading         = signal(false);
  errorMsg        = signal('');

  readonly modes: { value: InterviewMode; label: string; description: string }[] = [
    { value: 'AI', label: 'AI Adaptive Interviewer', description: 'Dynamic technical interview with context-aware follow-ups and live code evaluation' },
  ];

  readonly types: { value: ExtendedInterviewType; label: string; tag: string; description: string }[] = [
    { value: 'CODING',       label: 'Coding & Algorithms', tag: 'DSA', description: 'Data structures, algorithm complexity, problem-solving and clean code execution' },
    { value: 'JAVA_BACKEND', label: 'Java Backend Systems', tag: 'Spring', description: 'Spring Boot, concurrency, JPA/Hibernate, Kafka event streaming, and API design' },
    { value: 'DESIGN',       label: 'System Design & Scale', tag: 'Architecture', description: 'High-level architecture, caching, database sharding, trade-offs, and reliability' },
    { value: 'MIXED',        label: 'Comprehensive Evaluation', tag: 'Full Round', description: 'End-to-end multi-disciplinary interview covering algorithms, backend systems, and design' }
  ];

  readonly experienceLevels: { value: ExperienceLevel; label: string; tag: string; yearsLabel: string }[] = [
    { value: 'FRESHER', label: 'Entry Level', tag: 'L1', yearsLabel: '0 – 1 year experience' },
    { value: 'JUNIOR',  label: 'Associate Engineer', tag: 'L2', yearsLabel: '1 – 3 years experience' },
    { value: 'MID',     label: 'Mid-Level Engineer', tag: 'L3', yearsLabel: '3 – 5 years experience' },
    { value: 'SENIOR',  label: 'Senior Engineer', tag: 'L4', yearsLabel: '5 – 8 years experience' },
    { value: 'LEAD',    label: 'Staff / Principal', tag: 'L5', yearsLabel: '8+ years experience' },
  ];

  readonly timeOptions = [15, 30, 45, 60, 90];

  constructor(
    private interviewService: InterviewService,
    private router: Router
  ) {}

  startInterview(): void {
    this.loading.set(true);
    this.errorMsg.set('');

    // JAVA_BACKEND is a frontend-only session type; map to MIXED for backend
    const backendType = this.type() === 'JAVA_BACKEND' ? 'MIXED' : this.type();
    const payload = {
      mode:        this.mode(),
      type:        backendType as InterviewType,
      timeLimitMin: this.timeLimitMin()
    };

    // Persist both settings for the session component to use
    sessionStorage.setItem('timeLimitMin',    String(this.timeLimitMin()));
    sessionStorage.setItem('experienceLevel', this.experienceLevel());
    sessionStorage.setItem('interviewType',   this.type());
    sessionStorage.setItem('interviewMode',   this.mode());

    this.interviewService.createInterview(payload).subscribe({
      next: (res) => {

        if (!res?.data?.id) {
          this.loading.set(false);
          this.errorMsg.set('Failed to create interview — unexpected response.');
          return;
        }

        const interviewId = res.data.id;
        sessionStorage.setItem('currentInterviewId', interviewId);
        this.interviewService.startSession(interviewId, this.timeLimitMin()).subscribe({
          next: (sessionRes) => {

            // Handle both raw Session and ApiResponse<Session>
            const sessionId = sessionRes?.data?.id ?? (sessionRes as any)?.id;
            if (!sessionId) {
              this.loading.set(false);
              this.errorMsg.set('Session started but no session ID returned.');
              return;
            }

            sessionStorage.setItem('currentSessionId', sessionId);
            sessionStorage.setItem(`session_for_interview_${interviewId}`, sessionId);
            console.log('[Setup] Session created:', sessionId, '— navigating to session...');
            this.router.navigate(['/interview', sessionId]);
          },
          error: (err) => {
            console.error('[Setup] Session start error:', err);
            this.loading.set(false);
            this.errorMsg.set(`Could not start session: ${err?.error?.detail ?? err?.message ?? 'Server error'}`);
          }
        });
      },
      error: (err) => {
        console.error('[Setup] Create interview error:', err);
        this.loading.set(false);
        const detail = err?.error?.detail
          ?? (err?.error?.errors ? JSON.stringify(err.error.errors) : null)
          ?? err?.message
          ?? 'Server error';
        this.errorMsg.set(`Could not create interview: ${detail}`);
      }
    });
  }

  /** Offline fallback: navigate directly to the local question bank session */
  startDemoInterview(): void {
    sessionStorage.setItem('timeLimitMin',    String(this.timeLimitMin()));
    sessionStorage.setItem('experienceLevel', this.experienceLevel());
    sessionStorage.setItem('interviewType',   this.type());
    sessionStorage.setItem('interviewMode',   this.mode());
    this.router.navigate(['/interview', 'demo']);
  }
}
