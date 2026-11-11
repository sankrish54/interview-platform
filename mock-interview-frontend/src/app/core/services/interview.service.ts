import { Injectable, signal } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable, map, catchError, of } from 'rxjs';
import {
  Interview, InterviewMode, InterviewType, Session,
  Question, Answer, Report, DashboardStats,
  ApiResponse, PagedResponse
} from '../models';

@Injectable({ providedIn: 'root' })
export class InterviewService {
  private readonly interviewUrl = '/api/interviews';
  private readonly sessionUrl   = '/api/sessions';
  private readonly scoreUrl     = '/api/scoring';
  private readonly reportUrl    = '/api/reports';

  // Active session state
  activeSession = signal<Session | null>(null);
  activeQuestion = signal<Question | null>(null);

  constructor(private http: HttpClient) {}

  // ── Interviews ─────────────────────────────────────────────
  createInterview(payload: {
    mode: InterviewMode;
    type: InterviewType;
    timeLimitMin: number;
  }): Observable<ApiResponse<Interview>> {
    return this.http.post<ApiResponse<Interview>>(this.interviewUrl, payload);
  }

  getInterviews(page = 0, size = 10): Observable<PagedResponse<Interview>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedResponse<Interview>>(this.interviewUrl, { params });
  }

  getInterview(id: string): Observable<ApiResponse<Interview>> {
    return this.http.get<ApiResponse<Interview>>(`${this.interviewUrl}/${id}`);
  }

  joinInterview(id: string, role: 'candidate' | 'interviewer'): Observable<ApiResponse<Session>> {
    return this.http.put<ApiResponse<Session>>(`${this.interviewUrl}/${id}/join`, { role });
  }

  // ── Sessions ────────────────────────────────────────────────
  startSession(interviewId: string, timeLimitMin = 45): Observable<ApiResponse<Session>> {
    const params = new HttpParams().set('timeLimitMin', timeLimitMin);
    // session-service returns raw Session (not ApiResponse-wrapped) — normalize here
    return this.http.post<Session | ApiResponse<Session>>(
      `${this.sessionUrl}/interviews/${interviewId}/start`, {}, { params }
    ).pipe(
      map(res => {
        // If already wrapped (future-proofing), pass through; otherwise wrap it
        if ((res as ApiResponse<Session>).data !== undefined) return res as ApiResponse<Session>;
        return { success: true, data: res as Session, message: '' } as ApiResponse<Session>;
      })
    );
  }

  endSession(sessionId: string): Observable<ApiResponse<Session>> {
    return this.http.post<Session | ApiResponse<Session>>(`${this.sessionUrl}/${sessionId}/end`, {}).pipe(
      map(res => {
        if ((res as ApiResponse<Session>).data !== undefined) return res as ApiResponse<Session>;
        return { success: true, data: res as Session, message: '' } as ApiResponse<Session>;
      })
    );
  }

  /** Fetch real remaining seconds from Redis timer in session-service */
  getSessionTimer(sessionId: string): Observable<number> {
    return this.http.get<{ remainingSeconds: number }>(
      `${this.sessionUrl}/${sessionId}/timer`
    ).pipe(map(r => r.remainingSeconds));
  }

  // ── Questions ────────────────────────────────────────────────
  getQuestions(type?: string, difficulty?: string): Observable<ApiResponse<Question[]>> {
    let params = new HttpParams();
    if (type) params = params.set('type', type);
    if (difficulty) params = params.set('difficulty', difficulty);
    return this.http.get<ApiResponse<Question[]>>('/api/questions', { params });
  }

  // ── Code Execution ───────────────────────────────────────────
  executeCode(payload: {
    code: string;
    language: string;
    testCases: { input: string; expectedOutput: string }[];
  }): Observable<{
    verdict: string;
    passed: number;
    total: number;
    testResults: {
      input: string;
      expectedOutput: string;
      actualOutput: string;
      stderr: string;
      passed: boolean;
      status: string;
    }[];
  }> {
    return this.http.post<any>(`${this.scoreUrl}/execute`, payload);
  }

  // ── Answers ─────────────────────────────────────────────────
  submitAnswer(answer: Partial<Answer>): Observable<ApiResponse<Answer>> {
    return this.http.post<ApiResponse<Answer>>('/api/answers', answer);
  }

  // ── AI Interviewer Chat ─────────────────────────────────────
  /** Calls the real OpenAI-backed AI interviewer. Returns the interviewer's reply text. */
  aiInterviewerChat(payload: {
    questionTitle: string;
    questionDescription: string;
    questionType: string;
    candidateMessage: string;
    conversationHistory: string;
  }): Observable<{ reply: string }> {
    return this.http.post<{ reply: string }>(`${this.scoreUrl}/chat`, payload);
  }

  // ── Reports ─────────────────────────────────────────────
  createReport(payload: {
    sessionId: string;
    candidateId: string;
    scores: { metric: string; value: number; weight: number }[];
    summary: string;
    recommendations: string[];
  }): Observable<ApiResponse<Report>> {
    return this.http.post<ApiResponse<Report>>(this.reportUrl, payload);
  }

  getReport(sessionId: string): Observable<ApiResponse<Report>> {
    // Backend: GET /api/reports/session/{id}
    return this.http.get<ApiResponse<Report>>(`${this.reportUrl}/session/${sessionId}`);
  }

  getReports(page = 0, size = 10): Observable<PagedResponse<Report>> {
    const params = new HttpParams().set('page', page).set('size', size);
    return this.http.get<PagedResponse<Report>>(this.reportUrl, { params });
  }

  // ── Dashboard stats ─────────────────────────────────────────
  getDashboardStats(): Observable<ApiResponse<DashboardStats>> {
    // Backend: GET /api/reports/dashboard/stats
    return this.http.get<ApiResponse<DashboardStats>>(`${this.reportUrl}/dashboard/stats`);
  }

  // ── AI Question Generation ───────────────────────────────────
  /**
   * Calls backend Gemini endpoint to generate fresh, unique interview questions on-the-fly.
   * Returns an Observable that resolves to an array of Question objects.
   * Falls back gracefully — returns empty array if AI is unavailable.
   */
  /** Fetch random PDF-sourced questions from the admin question bank */
  getPdfQuestions(n: number, category = 'ALL'): Observable<{ questions: any[]; count: number }> {
    return this.http.get<{ questions: any[]; count: number }>(
      `/api/scoring/pdf/session-questions?n=${n}&category=${category}`
    ).pipe(catchError(() => of({ questions: [], count: 0 })));
  }

  generateAiQuestions(payload: {
    topic: string;
    experienceLevel: string;
    interviewType: string;
    count: number;
  }): Observable<{ questions: any[]; count: number; generated: boolean }> {
    return this.http.post<{ questions: any[]; count: number; generated: boolean }>(
      `${this.scoreUrl}/generate-questions`,
      payload
    );
  }

  /**
   * Ask Gemini to rephrase a raw question into a clean short interview question.
   * Strict: 2–3 sentences only, plain text, no markdown, no lists.
   */
  rephraseQuestion(title: string, description: string): Observable<{ reply: string }> {
    // Strip markdown before sending
    const cleanDesc = description
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/#{1,4} /g, '')
      .replace(/\n+/g, ' ')
      .slice(0, 500);

    const prompt =
      `You are a senior technical interviewer asking a question in a live interview. ` +
      `Rewrite the following as a clear, well-structured interview question in 3 to 4 sentences. ` +
      `The question should be complete and clear — introduce the topic, ask the main question, ` +
      `and include one follow-up like "Can you explain how it works internally?" or "Can you give an example?". ` +
      `STRICT RULES: No bullet points. No numbered lists. No markdown. No code blocks. ` +
      `Write in plain English exactly as an interviewer would speak it aloud. ` +
      `Return ONLY the question text, nothing else. ` +
      `Topic: "${title}". Background context: "${cleanDesc}"`;

    return this.http.post<{ reply: string }>(`${this.scoreUrl}/chat`, {
      questionTitle: title,
      questionDescription: cleanDesc,
      questionType: 'THEORY',
      candidateMessage: prompt,
      conversationHistory: ''
    });
  }

  /**
   * Ask Gemini to immediately analyze a candidate's answer.
   * Returns 3–4 sentences: what's right, what's wrong, score out of 10.
   */
  analyzeAnswer(questionTitle: string, questionDescription: string, candidateAnswer: string, modelAnswer?: string): Observable<{ reply: string }> {
    const answer = candidateAnswer.trim().slice(0, 600);
    if (!answer || answer.length < 10) {
      return of({ reply: `No answer was provided for "${questionTitle}". Please attempt the question before submitting. Score: 0/10.` });
    }

    const modelRef = modelAnswer
      ? ` The expected key points are: "${modelAnswer.slice(0, 300)}".`
      : '';

    const prompt =
      `You are a strict but fair senior technical interviewer.` +
      ` Question asked: "${questionTitle}".${modelRef}` +
      ` Candidate's answer: "${answer}".` +
      ` Analyze in EXACTLY 3 to 4 plain sentences.` +
      ` Sentence 1: what the candidate got right.` +
      ` Sentence 2: what is missing or incorrect.` +
      ` Sentence 3: one concrete improvement tip.` +
      ` Sentence 4: end with "Score: X/10" only.` +
      ` No bullet points. No markdown. No headers. Plain text only.`;

    return this.http.post<{ reply: string }>(`${this.scoreUrl}/chat`, {
      questionTitle,
      questionDescription: questionDescription.slice(0, 300),
      questionType: 'THEORY',
      candidateMessage: prompt,
      conversationHistory: ''
    });
  }

  /**
   * Generate a comprehensive end-of-interview analysis.
   * Summarises all Q&A pairs and gives overall rating/recommendation.
   */
  finalInterviewAnalysis(
    history: { question: string; answer: string; score: string }[],
    level: string,
    type: string
  ): Observable<{ reply: string }> {
    const qa = history
      .map((h, i) => `Q${i + 1}: "${h.question}" — Score: ${h.score}`)
      .join('. ');

    const scores = history.map(h => parseInt(h.score) || 0);
    const avg = scores.length
      ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)
      : 0;

    const prompt =
      `You are a senior technical interviewer who just completed a ${type} interview ` +
      `for a ${level}-level candidate. ` +
      `Here is the question-by-question performance: ${qa}. ` +
      `Average score: ${avg}/10. ` +
      `Write a final interview report in 5 to 6 plain sentences. ` +
      `Cover: overall performance verdict, strongest area, weakest area, ` +
      `whether they are ready for ${level} level (yes/no/borderline), ` +
      `and one key thing to improve. ` +
      `End with: "Final Rating: X/10 — [Excellent/Good/Average/Needs Improvement]". ` +
      `No bullet points. No markdown. Plain text only.`;

    return this.http.post<{ reply: string }>(`${this.scoreUrl}/chat`, {
      questionTitle: `Final Interview Analysis — ${type} — ${level}`,
      questionDescription: qa,
      questionType: 'THEORY',
      candidateMessage: prompt,
      conversationHistory: ''
    });
  }
}
