// ============================================================
//  Core Domain Models
// ============================================================

export interface User {
  id: string;
  email: string;
  fullName: string;
  role: 'CANDIDATE' | 'INTERVIEWER' | 'ADMIN';
  avatarUrl?: string;
  createdAt: string;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
}

export type Difficulty = 'EASY' | 'MEDIUM' | 'HARD';
export type InterviewMode = 'AI' | 'PEER';
export type InterviewType = 'CODING' | 'DESIGN' | 'MIXED';
export type InterviewStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';
export type SessionStatus = 'ACTIVE' | 'COMPLETED' | 'ABANDONED';
export type QuestionCategory = 'CODING' | 'DESIGN' | 'BEHAVIORAL' | 'JAVA_BACKEND';

export type QuestionType = 'CODING' | 'THEORY';

export interface TestCase {
  input: string;
  expectedOutput: string;
  isHidden: boolean;
}

export interface Question {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  category: QuestionCategory;
  questionType: QuestionType;
  tags: string[];
  testCases?: TestCase[];
  hints?: string[];
  answer?: string;          // model answer — used by AI to grade candidate response
}

export interface Interview {
  id: string;
  candidateId: string;
  interviewerId?: string;
  mode: InterviewMode;
  type: InterviewType;
  status: InterviewStatus;
  timeLimitMin: number;
  scheduledAt?: string;
  createdAt: string;
}

export interface Session {
  id: string;
  interviewId: string;
  candidateId?: string;
  interviewerId?: string;
  jitsiRoom?: string;      // matches backend field name: jitsiRoom (not jitsiRoomId)
  codeSnapshot?: string;
  language?: string;
  startedAt?: string;      // matches backend: startedAt (not startTime)
  endedAt?: string;        // matches backend: endedAt (not endTime)
  status: SessionStatus;
}

export interface Answer {
  id: string;
  sessionId: string;
  questionId: string;
  code?: string;
  language: string;
  whiteboardData?: any;
  submittedAt: string;
  executionResult?: ExecutionResult;
}

export interface ExecutionResult {
  stdout?: string;
  stderr?: string;
  status: string;
  time?: string;
  memory?: number;
  testsPassed?: number;
  testsTotal?: number;
}

export interface TranscriptEntry {
  id: string;
  sessionId: string;
  speaker: 'CANDIDATE' | 'INTERVIEWER' | 'AI';
  content: string;
  timestampMs: number;
  fillerWords?: string[];
  confidence?: number;
}

export type MetricKey =
  | 'code_correctness'
  | 'code_quality'
  | 'problem_understanding'
  | 'communication'
  | 'confidence'
  | 'timeliness';

export interface Score {
  id: string;
  sessionId: string;
  metric: MetricKey;
  value: number;
  maxValue: number;
  weight: number;
  notes?: string;
}

export interface Report {
  id: string;
  sessionId: string;
  candidateId?: string;
  totalScore: number;
  summary?: string;
  recommendations?: string[];
  scores?: Score[];               // populated client-side from scoring-service
  transcriptHighlights?: TranscriptEntry[]; // populated client-side if needed
  createdAt: string;
}

// ── Dashboard stats ──────────────────────────────────────────
export interface DashboardStats {
  totalInterviews: number;
  completedInterviews: number;
  averageScore: number;
  improvementPercent: number;
  streakDays: number;
}

// ── WebSocket event types ────────────────────────────────────
export interface SessionEvent {
  type: 'CODE_UPDATE' | 'CHAT_MESSAGE' | 'TIMER_SYNC' | 'WHITEBOARD_UPDATE' | 'SESSION_END';
  sessionId: string;
  payload: any;
  timestamp: number;
}

export interface ChatMessage {
  id: string;
  sessionId: string;
  sender: string;
  senderName: string;
  content: string;
  timestamp: number;
}

// ── API response wrappers ────────────────────────────────────
export interface ApiResponse<T> {
  data: T;
  message?: string;
  success: boolean;
}

export interface PagedResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  page: number;
  size: number;
}
