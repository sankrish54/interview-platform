import { Component, OnInit, signal, computed } from '@angular/core';
import { RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { InterviewService } from '../../core/services/interview.service';
import { AuthService } from '../../core/services/auth.service';
import { Interview, DashboardStats } from '../../core/models';

// ── Fallback data (shown when backend is offline) ──────────────────────────
const FALLBACK_STATS: DashboardStats = {
  totalInterviews: 0,
  completedInterviews: 0,
  averageScore: 0,
  improvementPercent: 0,
  streakDays: 0
};

@Component({
  selector: 'app-dashboard',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './dashboard.component.html',
  styleUrl: './dashboard.component.css'
})
export class DashboardComponent implements OnInit {
  stats      = signal<DashboardStats>(FALLBACK_STATS);
  interviews = signal<Interview[]>([]);
  loading    = signal(true);
  apiError   = signal(false);

  // Computed properties from real interview list
  codingCount = computed(() => this.interviews().filter(i => i.type === 'CODING').length);
  designCount = computed(() => this.interviews().filter(i => i.type === 'DESIGN').length);
  completionRate = computed(() => {
    const total = this.stats().totalInterviews;
    if (!total || total === 0) return 0;
    return Math.round((this.stats().completedInterviews / total) * 100);
  });

  /** Safely extracts the first word of the user's full name for the greeting. */
  firstName(): string {
    return this.auth.user()?.fullName?.split(' ')[0] ?? 'Engineer';
  }

  constructor(public auth: AuthService, private interviewService: InterviewService) {}

  ngOnInit(): void {
    this.loadDashboard();
  }

  // ── Real API calls with graceful fallback ─────────────────────────────────
  loadDashboard(): void {
    this.loading.set(true);
    this.apiError.set(false);

    // Load stats
    this.interviewService.getDashboardStats().subscribe({
      next: res => {
        if (res?.data) this.stats.set(res.data);
        this.loading.set(false);
      },
      error: () => {
        this.apiError.set(true);
        this.loading.set(false);
      }
    });

    // Load interview history
    this.interviewService.getInterviews(0, 20).subscribe({
      next: res => {
        if (res?.content?.length) this.interviews.set(res.content);
      },
      error: () => {
        this.interviews.set([]);
      }
    });
  }

  retry(): void {
    this.loadDashboard();
  }

  getTypeLabel(type: string): string {
    const map: Record<string, string> = {
      CODING: 'Coding Round',
      DESIGN: 'System Design',
      MIXED: 'Full Stack Round'
    };
    return map[type] ?? `${type} Round`;
  }

  getModeLabel(mode: string): string {
    return mode === 'AI' ? 'AI Interviewer' : 'Peer Interview';
  }
}
