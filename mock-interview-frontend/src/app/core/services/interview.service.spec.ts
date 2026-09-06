import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { InterviewService } from './interview.service';

describe('InterviewService', () => {
  let service: InterviewService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [InterviewService, provideHttpClient(), provideHttpClientTesting()] });
    service = TestBed.inject(InterviewService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests paged interviews with page and size parameters', () => {
    service.getInterviews(2, 25).subscribe();
    const request = http.expectOne(r => r.url === '/api/interviews');
    expect(request.request.params.get('page')).toBe('2');
    expect(request.request.params.get('size')).toBe('25');
    request.flush({ content: [], totalElements: 0, totalPages: 0, page: 2, size: 25 });
  });

  it('normalizes raw sessions returned by session-service', () => {
    const raw = { id: 's1', interviewId: 'i1', status: 'ACTIVE' };
    let response: any;
    service.startSession('i1', 30).subscribe(value => response = value);
    const request = http.expectOne(r => r.url === '/api/sessions/interviews/i1/start');
    expect(request.request.params.get('timeLimitMin')).toBe('30');
    request.flush(raw);
    expect(response).toEqual({ success: true, data: raw, message: '' });
  });

  it('maps the session timer and falls back to an empty PDF question set on errors', () => {
    let seconds: number | undefined;
    service.getSessionTimer('s1').subscribe(value => seconds = value);
    http.expectOne('/api/sessions/s1/timer').flush({ remainingSeconds: 123 });
    expect(seconds).toBe(123);

    let pdf: any;
    service.getPdfQuestions(3, 'CODING').subscribe(value => pdf = value);
    http.expectOne('/api/scoring/pdf/session-questions?n=3&category=CODING').flush('offline', { status: 503, statusText: 'Unavailable' });
    expect(pdf).toEqual({ questions: [], count: 0 });
  });

  it('sends code execution and dashboard requests to their owning endpoints', () => {
    service.executeCode({ code: 'x', language: 'java', testCases: [] }).subscribe();
    http.expectOne('/api/scoring/execute').flush({ verdict: 'Accepted' });
    service.getDashboardStats().subscribe();
    http.expectOne('/api/reports/dashboard/stats').flush({ success: true, data: {} });
  });
});