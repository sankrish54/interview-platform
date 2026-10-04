import { Component, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Router } from '@angular/router';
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

  readonly modes: { value: InterviewMode; label: string; icon: string; description: string }[] = [
    { value: 'AI', label: 'AI Interviewer', icon: '🤖', description: 'Practice with an AI that asks follow-up questions' },
  ];

  readonly types: { value: ExtendedInterviewType; label: string; icon: string; description: string }[] = [
    { value: 'CODING',       label: 'Coding Round',          icon: '💻', description: 'DSA, algorithms, Java/Spring code challenges' },
    { value: 'JAVA_BACKEND', label: 'Java Backend Interview', icon: '☕', description: 'Spring Boot · Microservices · Kafka · JPA — full backend round' },
    { value: 'DESIGN',       label: 'System Design',         icon: '🏗️', description: 'Architecture design, scalability, trade-offs, real-world systems' },
    { value: 'MIXED',        label: '⚡ Mixed Round',    icon: '⚡', description: 'DSA Coding + Java Backend + System Design — 3 rounds combined' }
  ];

  readonly experienceLevels: { value: ExperienceLevel; label: string; icon: string; yearsLabel: string }[] = [
    { value: 'FRESHER', label: 'Fresher',       icon: '🌱', yearsLabel: '0 – 1 year'  },
    { value: 'JUNIOR',  label: 'Junior',         icon: '⚡', yearsLabel: '1 – 3 years' },
    { value: 'MID',     label: 'Mid-level',      icon: '🔥', yearsLabel: '3 – 5 years' },
    { value: 'SENIOR',  label: 'Senior',         icon: '🚀', yearsLabel: '5 – 8 years' },
    { value: 'LEAD',    label: 'Lead / Architect',icon: '🏆', yearsLabel: '8+ years'    },
  ];

  readonly timeOptions = [15, 30, 45, 60, 90];

  constructor(private interviewService: InterviewService, private router: Router) {}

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
        this.interviewService.startSession(interviewId, this.timeLimitMin()).subscribe({
          next: (sessionRes) => {

            // Handle both raw Session and ApiResponse<Session>
            const sessionId = sessionRes?.data?.id ?? (sessionRes as any)?.id;
            if (!sessionId) {
              this.loading.set(false);
              this.errorMsg.set('Session started but no session ID returned.');
              return;
            }

            console.log('[Setup] Session created:', sessionId, '— navigating...');

            // Navigate to session. .then() handles the case where a guard
            // cancels the navigation (e.g. auth guard, route error) — without
            // this, loading stays true forever if navigation is blocked.
            this.router.navigate(['/interview', sessionId]).then(success => {
              if (!success) {
                // Angular router cancelled the navigation — fall back to hard redirect
                console.warn('[Setup] router.navigate returned false — using hard redirect');
                window.location.href = `/interview/${sessionId}`;
              }
            }).catch(navErr => {
              console.error('[Setup] Navigation error:', navErr);
              this.loading.set(false);
              this.errorMsg.set('Navigation failed — please try again.');
            });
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
