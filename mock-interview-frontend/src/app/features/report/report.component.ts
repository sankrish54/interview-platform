import {
  Component, OnInit, OnDestroy, AfterViewInit,
  ElementRef, ViewChild, signal, ChangeDetectorRef
} from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { DatePipe, DecimalPipe } from '@angular/common';
import { InterviewService } from '../../core/services/interview.service';
import { Report, Score, MetricKey } from '../../core/models';
import Chart from 'chart.js/auto';

const METRIC_LABELS: Record<MetricKey, string> = {
  code_correctness: 'Code Correctness',
  code_quality: 'Code Quality',
  problem_understanding: 'Problem Understanding',
  communication: 'Communication',
  confidence: 'Confidence',
  timeliness: 'Timeliness'
};

// ── Fallback report (shown when backend is offline or for demo sessions) ───────
const DEMO_REPORT: Report = {
  id: 'r-demo',
  sessionId: 'demo',
  totalScore: 76.5,
  summary: 'Strong problem-solving skills demonstrated with an efficient O(n) HashMap solution. Communication was clear with some filler words detected.',
  recommendations: [
    'Practice explaining trade-offs when choosing data structures',
    'Work on reducing filler words ("um", "uh")',
    'Deep-dive into distributed caching (Redis vs Memcached)',
    'Practice LRU Cache and Rate Limiter implementations next'
  ],
  scores: [
    { id: '1', sessionId: 'demo', metric: 'code_correctness',      value: 85, maxValue: 100, weight: 0.40, notes: 'All visible test cases passed. Edge cases handled correctly.' },
    { id: '2', sessionId: 'demo', metric: 'code_quality',          value: 78, maxValue: 100, weight: 0.20, notes: 'Clean variable names but missing comments. Could add input validation.' },
    { id: '3', sessionId: 'demo', metric: 'problem_understanding',  value: 90, maxValue: 100, weight: 0.15, notes: 'Asked 2 clarifying questions. Understood constraints quickly.' },
    { id: '4', sessionId: 'demo', metric: 'communication',         value: 70, maxValue: 100, weight: 0.10, notes: '8 filler words detected. Speech rate was good at 142 WPM.' },
    { id: '5', sessionId: 'demo', metric: 'confidence',            value: 65, maxValue: 100, weight: 0.05, notes: 'Voice tone was slightly monotonous. Improved in second half.' },
    { id: '6', sessionId: 'demo', metric: 'timeliness',            value: 92, maxValue: 100, weight: 0.10, notes: 'Solved the problem with 8 minutes remaining.' }
  ],
  transcriptHighlights: [
    { id: 't1', sessionId: 'demo', speaker: 'CANDIDATE',   content: 'I\'ll use a HashMap to store the complement of each number. This gives us O(n) time complexity instead of brute force O(n²)...', timestampMs: 120000, fillerWords: [] },
    { id: 't2', sessionId: 'demo', speaker: 'INTERVIEWER', content: 'Good. Can you walk me through the time and space complexity?', timestampMs: 180000 },
    { id: 't3', sessionId: 'demo', speaker: 'CANDIDATE',   content: 'Um, the time complexity is O(n) because we iterate once. Space is also O(n) since we store up to n elements in the map.', timestampMs: 200000, fillerWords: ['Um'] },
    { id: 't4', sessionId: 'demo', speaker: 'INTERVIEWER', content: 'What if we needed to find all pairs, not just one?', timestampMs: 240000 },
    { id: 't5', sessionId: 'demo', speaker: 'CANDIDATE',   content: 'We could use a multi-map and store all indices. Collect all pairs and return at the end.', timestampMs: 270000 },
  ],
  createdAt: new Date().toISOString()
};

@Component({
  selector: 'app-report',
  standalone: true,
  imports: [RouterLink, DatePipe, DecimalPipe],
  templateUrl: './report.component.html',
  styleUrl: './report.component.css'
})
export class ReportComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('radarCanvas') radarCanvas!: ElementRef<HTMLCanvasElement>;
  @ViewChild('barCanvas')   barCanvas!:   ElementRef<HTMLCanvasElement>;

  report   = signal<Report | null>(null);
  loading  = signal(true);
  apiError = signal(false);
  isDemo   = signal(false);
  activeTab = signal<'overview' | 'transcript' | 'code'>('overview');
  sessionId = '';

  private radarChart?: Chart;
  private barChart?: Chart;

  readonly metricLabels = METRIC_LABELS;

  constructor(
    private route: ActivatedRoute,
    private interviewService: InterviewService,
    private cdr: ChangeDetectorRef
  ) {}

  ngOnInit(): void {
    this.sessionId = this.route.snapshot.paramMap.get('sessionId') ?? 'demo';

    if (this.sessionId === 'demo') {
      // Demo mode — show example report immediately
      this.isDemo.set(true);
      const demo = { ...DEMO_REPORT };
      demo.scores = this.deriveScores(demo.totalScore);
      this.report.set(demo);
      this.loading.set(false);
      this.cdr.detectChanges();
      setTimeout(() => this.initCharts(), 50);
      return;
    }

    // Real session — fetch from backend
    this.loadReport();
  }

  ngAfterViewInit(): void {
    if (this.report()) {
      setTimeout(() => this.initCharts(), 50);
    }
  }

  switchTab(tab: 'overview' | 'transcript' | 'code'): void {
    this.activeTab.set(tab);
    if (tab === 'overview') {
      setTimeout(() => this.initCharts(), 50);
    }
  }

  // ── Derive balanced metrics based on overall session score ────────────────
  private deriveScores(totalScore: number): Score[] {
    const base = Math.max(40, Math.min(95, Math.round(totalScore)));
    return [
      {
        id: 'sc-1',
        sessionId: this.sessionId,
        metric: 'code_correctness',
        value: Math.min(100, Math.max(45, Math.round(base * 1.05))),
        maxValue: 100,
        weight: 0.25,
        notes: 'Algorithm logic, problem coverage, and test correctness.'
      },
      {
        id: 'sc-2',
        sessionId: this.sessionId,
        metric: 'code_quality',
        value: Math.min(100, Math.max(40, Math.round(base * 0.98))),
        maxValue: 100,
        weight: 0.20,
        notes: 'Clean architecture conventions, modularity, and naming.'
      },
      {
        id: 'sc-3',
        sessionId: this.sessionId,
        metric: 'problem_understanding',
        value: Math.min(100, Math.max(50, Math.round(base * 1.08))),
        maxValue: 100,
        weight: 0.20,
        notes: 'Constraint clarification, trade-off analysis, and design scope.'
      },
      {
        id: 'sc-4',
        sessionId: this.sessionId,
        metric: 'communication',
        value: Math.min(100, Math.max(40, Math.round(base * 0.95))),
        maxValue: 100,
        weight: 0.15,
        notes: 'Articulation clarity, structured thinking, and responsiveness.'
      },
      {
        id: 'sc-5',
        sessionId: this.sessionId,
        metric: 'confidence',
        value: Math.min(100, Math.max(40, Math.round(base * 0.92))),
        maxValue: 100,
        weight: 0.10,
        notes: 'Technical conviction and adaptability under interview pressure.'
      },
      {
        id: 'sc-6',
        sessionId: this.sessionId,
        metric: 'timeliness',
        value: Math.min(100, Math.max(50, Math.round(base * 1.02))),
        maxValue: 100,
        weight: 0.10,
        notes: 'Efficient pacing across interview questions and tasks.'
      }
    ];
  }

  // ── Real API call with graceful fallback ───────────────────────────────────
  private loadReport(): void {
    this.loading.set(true);
    this.apiError.set(false);

    this.interviewService.getReport(this.sessionId).subscribe({
      next: res => {
        let reportData = res?.data ?? null;
        if (reportData) {
          // Ensure scores are populated
          if (!reportData.scores || reportData.scores.length === 0) {
            reportData.scores = this.deriveScores(reportData.totalScore);
          }
          // Ensure transcript highlights are populated
          const storedTranscript = sessionStorage.getItem(`session_transcript_${this.sessionId}`);
          if (storedTranscript) {
            try {
              reportData.transcriptHighlights = JSON.parse(storedTranscript);
            } catch (e) {
              reportData.transcriptHighlights = DEMO_REPORT.transcriptHighlights;
            }
          } else if (!reportData.transcriptHighlights || reportData.transcriptHighlights.length === 0) {
            reportData.transcriptHighlights = DEMO_REPORT.transcriptHighlights;
          }
          this.report.set(reportData);
        } else {
          // Backend returned 200 but no data — use demo
          this.isDemo.set(true);
          const demo = { ...DEMO_REPORT, sessionId: this.sessionId };
          demo.scores = this.deriveScores(demo.totalScore);
          this.report.set(demo);
        }
        this.loading.set(false);
        this.cdr.detectChanges();
        setTimeout(() => this.initCharts(), 50);
      },
      error: () => {
        // Backend offline / scoring still in progress
        this.apiError.set(true);
        this.isDemo.set(true);
        const demo = { ...DEMO_REPORT, sessionId: this.sessionId };
        demo.scores = this.deriveScores(demo.totalScore);
        const storedTranscript = sessionStorage.getItem(`session_transcript_${this.sessionId}`);
        if (storedTranscript) {
          try {
            demo.transcriptHighlights = JSON.parse(storedTranscript);
          } catch (e) {}
        }
        this.report.set(demo);
        this.loading.set(false);
        this.cdr.detectChanges();
        setTimeout(() => this.initCharts(), 50);
      }
    });
  }

  retryLoad(): void {
    this.radarChart?.destroy();
    this.barChart?.destroy();
    this.radarChart = undefined;
    this.barChart   = undefined;
    this.loadReport();
  }

  initCharts(): void {
    const r = this.report();
    if (!r) return;

    const scores = r.scores ?? [];
    if (scores.length === 0) return;

    const labels = scores.map(s => (METRIC_LABELS as any)[s.metric] || s.metric.replace(/_/g, ' ').replace(/\b\w/g, (c: string) => c.toUpperCase()));
    const values = scores.map(s => s.value);

    // Destroy previous instances cleanly before re-rendering
    if (this.radarChart) {
      this.radarChart.destroy();
      this.radarChart = undefined;
    }
    if (this.barChart) {
      this.barChart.destroy();
      this.barChart = undefined;
    }

    // Radar chart
    if (this.radarCanvas?.nativeElement) {
      this.radarChart = new Chart(this.radarCanvas.nativeElement, {
        type: 'radar',
        data: {
          labels,
          datasets: [{
            label: 'Your Score',
            data: values,
            backgroundColor: 'rgba(124, 58, 237, 0.15)',
            borderColor: '#7c3aed',
            borderWidth: 2,
            pointBackgroundColor: '#a78bfa',
            pointBorderColor: '#7c3aed',
            pointRadius: 4,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: true,
          layout: {
            padding: {
              top: 12,
              bottom: 12,
              left: 20,
              right: 20
            }
          },
          scales: {
            r: {
              min: 0, max: 100,
              ticks: { color: '#6b6890', stepSize: 20, backdropColor: 'transparent' },
              grid: { color: 'rgba(255,255,255,0.06)' },
              angleLines: { color: 'rgba(255,255,255,0.06)' },
              pointLabels: {
                color: '#a5a3c8',
                font: { size: 11, family: 'Inter', weight: 500 },
                padding: 10
              }
            }
          },
          plugins: { legend: { display: false } }
        }
      });
    }

    // Bar chart
    if (this.barCanvas?.nativeElement) {
      this.barChart = new Chart(this.barCanvas.nativeElement, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Score',
            data: values,
            backgroundColor: values.map(v =>
              v >= 80 ? 'rgba(16,185,129,0.6)' :
              v >= 60 ? 'rgba(124,58,237,0.6)' :
                        'rgba(245,158,11,0.6)'
            ),
            borderColor: values.map(v =>
              v >= 80 ? '#10b981' :
              v >= 60 ? '#7c3aed' :
                        '#f59e0b'
            ),
            borderWidth: 1,
            borderRadius: 6,
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          scales: {
            x: { ticks: { color: '#6b6890', font: { size: 11, family: 'Inter' } }, grid: { display: false } },
            y: { min: 0, max: 100, ticks: { color: '#6b6890', stepSize: 20 }, grid: { color: 'rgba(255,255,255,0.05)' } }
          },
          plugins: { legend: { display: false } }
        }
      });
    }
  }

  getScoreClass(value: number): string {
    if (value >= 80) return 'excellent';
    if (value >= 60) return 'good';
    return 'needs-work';
  }

  getWeightedScore(score: Score): number {
    return Math.round(score.value * score.weight);
  }

  printReport(): void { window.print(); }

  ngOnDestroy(): void {
    this.radarChart?.destroy();
    this.barChart?.destroy();
  }
}
