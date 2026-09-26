import { Component, OnInit, signal, computed, ElementRef, ViewChild, AfterViewInit } from '@angular/core';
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
export class DashboardComponent implements OnInit, AfterViewInit {
  @ViewChild('progressCanvas') progressCanvas!: ElementRef<HTMLCanvasElement>;

  stats      = signal<DashboardStats>(FALLBACK_STATS);
  interviews = signal<Interview[]>([]);
  loading    = signal(true);
  apiError   = signal(false);

  // Computed properties from real interview list
  codingCount = computed(() => this.interviews().filter(i => i.type === 'CODING').length);
  designCount = computed(() => this.interviews().filter(i => i.type === 'DESIGN').length);

  /** Safely extracts the first word of the user's full name for the greeting. */
  firstName(): string {
    return this.auth.user()?.fullName?.split(' ')[0] ?? 'Engineer';
  }

  constructor(public auth: AuthService, private interviewService: InterviewService) {}

  ngOnInit(): void {
    this.loadDashboard();
  }

  ngAfterViewInit(): void {
    // Ring drawn after data loads
    if (!this.loading()) this.drawProgressRing();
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
        setTimeout(() => this.drawProgressRing(), 0);
      },
      error: () => {
        this.apiError.set(true);
        this.loading.set(false);
        setTimeout(() => this.drawProgressRing(), 0);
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

  // ── Canvas progress ring ──────────────────────────────────────────────────
  drawProgressRing(): void {
    const canvas = this.progressCanvas?.nativeElement;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = 120;
    canvas.width  = size;
    canvas.height = size;

    const cx = size / 2, cy = size / 2, r = 50;
    const progress = Math.min(this.stats().averageScore / 100, 1);

    // Background ring
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, 2 * Math.PI);
    ctx.strokeStyle = 'rgba(255,255,255,0.06)';
    ctx.lineWidth = 10;
    ctx.stroke();

    // Progress ring with gradient
    const grd = ctx.createLinearGradient(0, 0, size, size);
    grd.addColorStop(0, '#7c3aed');
    grd.addColorStop(1, '#06b6d4');

    ctx.beginPath();
    ctx.arc(cx, cy, r, -Math.PI / 2, -Math.PI / 2 + 2 * Math.PI * progress);
    ctx.strokeStyle = grd;
    ctx.lineWidth = 10;
    ctx.lineCap = 'round';
    ctx.stroke();

    // Score text
    ctx.fillStyle = '#f1f0ff';
    ctx.font = 'bold 22px Inter';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const score = Math.round(this.stats().averageScore);
    ctx.fillText(score > 0 ? `${score}` : '—', cx, cy - 8);
    ctx.fillStyle = '#6b6890';
    ctx.font = '11px Inter';
    ctx.fillText('avg score', cx, cy + 12);
  }

  getTypeIcon(type: string): string {
    const icons: Record<string, string> = { CODING: '💻', DESIGN: '🏗️', MIXED: '⚡' };
    return icons[type] ?? '📋';
  }

  getModeLabel(mode: string): string {
    return mode === 'AI' ? '🤖 AI' : '👤 Peer';
  }
}
