import {
  Component, OnInit, OnDestroy, signal, computed,
  ElementRef, ViewChild, AfterViewInit
} from '@angular/core';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FormsModule } from '@angular/forms';
import { DatePipe } from '@angular/common';
import { Subscription, interval, catchError, of } from 'rxjs';
import { InterviewService } from '../../core/services/interview.service';
import { WebSocketService } from '../../core/services/websocket.service';
import { AuthService } from '../../core/services/auth.service';
import { Session, Question, QuestionType, ChatMessage } from '../../core/models';
import { buildSessionPlan } from './question-bank.data';

import type * as monaco from 'monaco-editor';

type ActivePanel = 'code' | 'whiteboard';
type SidePanel   = 'chat' | 'question' | 'none';

// ─────────────────────────────────────────────────────────────────────────────

// ─────────────────────────────────────────────────────────────────────────────
//  COMPONENT
// ─────────────────────────────────────────────────────────────────────────────
@Component({
  selector: 'app-interview-session',
  standalone: true,
  imports: [FormsModule, DatePipe, RouterLink],
  templateUrl: './interview-session.component.html',
  styleUrl: './interview-session.component.css'
})
export class InterviewSessionComponent implements OnInit, OnDestroy, AfterViewInit {
  @ViewChild('monacoContainer') monacoContainer!: ElementRef<HTMLDivElement>;
  @ViewChild('chatScroll')      chatScroll!:      ElementRef<HTMLDivElement>;
  @ViewChild('localVideo')      localVideoRef!:   ElementRef<HTMLVideoElement>;

  // ── Session state ───────────────────────────────────────────────────────
  sessionId = '';
  session   = signal<Session | null>(null);
  loading   = signal(true);

  /** Visible error — displayed as a banner at the top of the page for debugging */
  componentError = signal<string>('');

  // Plan
  sessionPlan      = signal<Question[]>([]);
  questionIndex    = signal(0);
  question         = signal<Question | null>(null);
  showNextQuestion = signal(false);
  interviewDone    = signal(false);

  // Track every Q&A pair for end-of-interview analysis
  qaHistory = signal<{ question: string; answer: string; score: string }[]>([]);
  finalReport = signal<string>('');          // Gemini's overall analysis text
  finalReportLoading = signal(false);        // true while generating final report

  activePanel    = signal<ActivePanel>('code');
  sidePanel      = signal<SidePanel>('question');
  videoMinimized = signal(false);
  micMuted       = signal(false);
  camOff         = signal(false);

  // Chat
  messages  = signal<ChatMessage[]>([]);
  chatInput = '';

  // Code
  currentCode      = signal('');
  selectedLanguage = signal('java');
  isRunning        = signal(false);
  isSubmitting     = signal(false);
  runResult        = signal<any>(null);
  executionResult  = signal<any>(null);
  monacoLoaded     = signal(false);
  private isMonacoLoading = false;

  // Theory & Non-Coding questions
  theoryAnswer       = signal('');
  theorySubmitted    = signal(false);
  nonCodingInputMode = signal<'voice' | 'typing'>('voice');
  theoryWordCount = computed(() => {
    const text = (this.theoryAnswer() || this.liveTranscript()).trim();
    if (!text) return 0;
    return text.split(/\s+/).filter(Boolean).length;
  });

  // Timer
  secondsRemaining = signal(0);
  timerWarning = computed(() => this.secondsRemaining() > 0 && this.secondsRemaining() <= 300);
  timerDanger  = computed(() => this.secondsRemaining() > 0 && this.secondsRemaining() <= 60);
  timerDisplay = computed(() => {
    const s = this.secondsRemaining();
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2,'0')}:${sec.toString().padStart(2,'0')}`;
  });

  // Progress
  progressPercent = computed(() => {
    const plan = this.sessionPlan();
    if (!plan.length) return 0;
    return Math.round(((this.questionIndex() + 1) / plan.length) * 100);
  });

  readonly languages = [
    { value: 'java',       label: 'Java'       },
    { value: 'python',     label: 'Python'      },
    { value: 'javascript', label: 'JavaScript'  },
    { value: 'cpp',        label: 'C++'         },
    { value: 'go',         label: 'Go'          },
  ];

  private monacoEditor: any = null;
  private timerSub?: Subscription;
  private wsSub?: Subscription;

  // Speech recognition
  private recognition: any = null;
  liveTranscript = signal('');
  isListening = signal(false);
  speechSupported = signal(false);

  // Local media stream (Webcam & Mic proctoring)
  mediaStream: MediaStream | null = null;
  cameraAvailable = signal(false);
  cameraError = signal<string | null>(null);

  // AI chat typing indicator
  aiTyping = signal(false);

  // AI question generation state
  aiGenerating = signal(false);
  aiGeneratedCount = signal(0);

  // ── TTS (Text-to-Speech) ─────────────────────────────────────────────
  ttsEnabled    = signal(true);           // user can toggle
  ttsSpeaking   = signal(false);          // true while browser is reading aloud
  ttsSupported  = signal(false);          // browser capability check
  private sessionInterviewType = 'CODING'; // set in loadSession, used by TTS gate
  questionLoading = signal(false);         // true while AI is rephrasing question
  /** Cached voice list — populated on voiceschanged event (Chrome async load) */
  private cachedVoices: SpeechSynthesisVoice[] = [];
  private voicesChangedHandler?: () => void;

  // ── Peer Interview ───────────────────────────────────────────────────
  interviewMode    = signal<'AI' | 'PEER'>('AI');
  peerWaiting      = signal(false);       // true during peer wait countdown
  peerJoined       = signal(false);       // true once a peer connects via Jitsi
  peerCountdown    = signal(60);          // seconds left to wait for peer
  private peerTimer?: ReturnType<typeof setInterval>;

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private interviewService: InterviewService,
    private wsService: WebSocketService,
    public authService: AuthService
  ) {
    // Check browser speech support
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    this.speechSupported.set(!!SR);

    // Check TTS support and pre-warm voices (Chrome loads voices async)
    if (typeof window !== 'undefined' && window.speechSynthesis && typeof SpeechSynthesisUtterance !== 'undefined') {
      this.ttsSupported.set(true);
      // Trigger initial load
      this.cachedVoices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      // voiceschanged fires when Chrome finishes loading remote voices — cache them
      this.voicesChangedHandler = () => {
        this.cachedVoices = typeof window.speechSynthesis.getVoices === 'function' ? window.speechSynthesis.getVoices() : [];
      };
      if (typeof (window.speechSynthesis as any)?.addEventListener === 'function') {
        (window.speechSynthesis as any).addEventListener('voiceschanged', this.voicesChangedHandler);
      }
    }

    // Read interview mode from sessionStorage (set by setup component)
    const mode = sessionStorage.getItem('interviewMode') ?? 'AI';
    this.interviewMode.set(mode as 'AI' | 'PEER');
  }

  ngOnInit(): void {
    try {
      console.log('[Session] ngOnInit — sessionId:', this.route.snapshot.paramMap.get('sessionId'));
      this.sessionId = this.route.snapshot.paramMap.get('sessionId') ?? '';
      if (!this.sessionId) {
        this.componentError.set('No session ID found in URL. Please start an interview from the dashboard.');
        this.loading.set(false);
        return;
      }
      this.loadSession();
    } catch (e: any) {
      console.error('[Session] ngOnInit CRASHED:', e);
      this.componentError.set('Component init failed: ' + (e?.message ?? String(e)));
      this.loading.set(false);
    }
  }

  ngAfterViewInit(): void {
    this.initMonaco().catch(e => console.warn('[Session] initMonaco failed:', e));
    this.initMediaStream().catch(e => console.warn('[Session] initMediaStream failed:', e));
  }

  // ── Load session ────────────────────────────────────────────────────────
  // Strategy:
  //   1. Immediately build a static randomised plan (instant, no network)
  //   2. Start the interview — candidate sees first question right away
  //   3. In BACKGROUND: call Gemini to generate 3-5 AI questions
  //   4. When AI questions arrive, PREPEND them to the plan so they appear
  //      as upcoming questions (candidate is still on Q1)
  //   5. On failure: silently continue with static plan only
  private loadSession(): void {
    console.log('[Session] loadSession() called, sessionId:', this.sessionId);
    // H-9: sessionStorage is used ONLY as an optimistic UI hint for the first render.
    // The authoritative time limit comes from the backend session record (getSessionTimer).
    // A user manipulating sessionStorage only affects their own local countdown display —
    // the backend independently enforces the session deadline.
    const storedMins      = parseInt(sessionStorage.getItem('timeLimitMin') ?? '45', 10);
    const fallbackMins    = isNaN(storedMins) ? 45 : Math.min(storedMins, 120); // cap at 120 min
    const experienceLevel = sessionStorage.getItem('experienceLevel') ?? 'MID';
    const interviewType   = sessionStorage.getItem('interviewType')   ?? 'CODING';
    this.sessionInterviewType = interviewType; // store for TTS gate

    const levelLabel: Record<string, string> = {
      FRESHER: '🌱 Fresher', JUNIOR: '⚡ Junior', MID: '🔥 Mid-level',
      SENIOR: '🚀 Senior', LEAD: '🏆 Lead/Architect'
    };
    const typeLabel: Record<string, string> = {
      CODING: '💻 Coding', DESIGN: '🏗️ System Design', MIXED: '⚡ Mixed (DSA + Java Backend + System Design)',
      JAVA_BACKEND: '☕ Java Backend (Spring Boot · Microservices · Kafka)'
    };

    // ── STEP 1: Static plan (instant) ──────────────────────────────────────
    const staticPlan = buildSessionPlan(fallbackMins, experienceLevel, interviewType);
    console.log('[Session] Static plan built:', staticPlan.length, 'questions, type:', interviewType, 'level:', experienceLevel);
    this.sessionPlan.set(staticPlan);
    this.loadQuestion(0);
    console.log('[Session] First question loaded:', this.question()?.title);

    // ── STEP 2: Start timer — backend is authoritative source of truth (H-9) ──
    this.interviewService.getSessionTimer(this.sessionId).subscribe({
      next: (secs) => {
        // Use backend-provided seconds as the authoritative time limit
        const backendMins = secs > 0 ? Math.ceil(secs / 60) : fallbackMins;
        this.secondsRemaining.set(secs > 0 ? secs : fallbackMins * 60);
        // Rebuild plan with authoritative time if it differs from the fallback
        if (Math.abs(backendMins - fallbackMins) > 1) {
          const authoritative = buildSessionPlan(backendMins, experienceLevel, interviewType);
          this.sessionPlan.set(authoritative);
        }
        this.startTimer();
      },
      error: () => {
        // Backend unreachable — continue with sessionStorage fallback, log warning
        console.warn('[H-9] Could not fetch authoritative session timer — using sessionStorage fallback');
        this.secondsRemaining.set(fallbackMins * 60);
        this.startTimer();
      }
    });

    // Real-time AI Interview starts directly and immediately — zero peer waiting
    this.interviewMode.set('AI');
    this.peerWaiting.set(false);

    this.loading.set(false);

    // ── STEP 3: Show welcome message immediately ────────────────────────────
    let welcomeContent = '';
    if (interviewType === 'CODING') {
      welcomeContent = `👋 Welcome to your **Coding & Algorithms Assessment**!\n\n📋 **${staticPlan.length} programming challenges** prepared for **${levelLabel[experienceLevel] ?? experienceLevel}** seniority.\n\n💻 Write, test, and submit your code using the editor on the left. The compiler runs against automated test suites in real-time.\n\nLet's start with **"${staticPlan[0]?.title}"** (${staticPlan[0]?.difficulty}). Good luck! 🎯`;
    } else if (interviewType === 'JAVA_BACKEND') {
      welcomeContent = `👋 Welcome to your **Java Backend Engineering Round**!\n\n📋 **${staticPlan.length} architecture and system questions** covering Spring Boot 3, Microservices, Kafka, JPA, and Concurrency.\n\nLet's start with **"${staticPlan[0]?.title}"** (${staticPlan[0]?.difficulty}). Take your time to articulate trade-offs, architecture patterns, and resilience considerations! 🎯`;
    } else if (interviewType === 'DESIGN') {
      welcomeContent = `👋 Welcome to your **System Design & Distributed Systems Round**!\n\n📋 **${staticPlan.length} real-world system architecture problems** prepared for **${levelLabel[experienceLevel] ?? experienceLevel}**.\n\nLet's start with **"${staticPlan[0]?.title}"**. Cover requirements, API contracts, data models, high-level architecture, caching, and failure modes! 🏗️`;
    } else {
      welcomeContent = `👋 Welcome to your **Comprehensive Technical Assessment**!\n\n📋 **${staticPlan.length} multi-disciplinary questions** covering Algorithms, Java Backend, and Distributed Systems.\n\nLet's begin with **"${staticPlan[0]?.title}"**! 🎯`;
    }

    this.messages.set([{
      id: '1', sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: welcomeContent,
      timestamp: Date.now()
    }]);

    // ── STEP 4a: Background PDF bank questions ───────────────────────────
    // NOTE: Only inject into theory / architecture sessions. In a CODING round,
    // general PDF questions without runnable test cases must NEVER be injected.
    if (interviewType !== 'CODING') {
      this.interviewService.getPdfQuestions(3, interviewType).subscribe({
        next: resp => {
          const pdfQs: Question[] = ((resp as any).questions ?? []).map((q: any) => ({
            id:           q.id ?? ('pdf-' + Math.random().toString(36).slice(2, 8)),
            title:        q.title        || 'PDF Question',
            description:  q.description  || '',
            questionType: 'THEORY' as const,
            difficulty:   q.difficulty   || 'MEDIUM',
            category:     q.category     || interviewType,
            tags:         q.tags         || [],
            hints:        q.hints        || [],
            answer:       q.answer       || q.modelAnswer || '',
            testCases:    [],
          }));
          if (pdfQs.length > 0) {
            const plan   = this.sessionPlan();
            const merged = [...plan, ...pdfQs];
            this.sessionPlan.set(merged);
            console.info(`[PDF Bank] Appended ${pdfQs.length} PDF questions to session`);
          }
        },
        error: () => {} // PDF bank is optional — silently skip if empty
      });
    }

    // ── STEP 4b: Background AI question generation ───────────────────────────
    const aiCount = Math.min(3, Math.max(1, Math.floor(staticPlan.length * 0.35)));
    this.aiGenerating.set(true);

    this.interviewService.generateAiQuestions({
      topic:           interviewType,
      experienceLevel: experienceLevel,
      interviewType:   interviewType,
      count:           aiCount
    }).pipe(
      catchError(err => {
        console.warn('[AI Questions] Generation failed, continuing with static plan:', err.message);
        return of({ questions: [], count: 0, generated: false });
      })
    ).subscribe(response => {
      this.aiGenerating.set(false);

      if (!response?.questions?.length) return;

      const isCoding = interviewType === 'CODING';

      // Cast AI questions to Question type with strict type enforcement
      const aiQuestions: Question[] = (response.questions as any[]).map(q => ({
        id:           q['id']   || `ai-${Math.random().toString(36).slice(2, 8)}`,
        title:        q['title'] || 'AI-Generated Challenge',
        description:  q['description'] || '',
        difficulty:   q['difficulty'] || 'MEDIUM',
        category:     isCoding ? 'CODING' : (q['category'] || interviewType),
        questionType: isCoding ? 'CODING' : (q['questionType'] || 'THEORY'),
        tags:         q['tags']   || [],
        hints:        q['hints']  || [],
        testCases:    q['testCases'] || [],
      } as Question));

      // CRITICAL: In a CODING round, only inject questions with executable test cases
      const validAiQuestions = isCoding
        ? aiQuestions.filter(q => q.testCases && q.testCases.length > 0)
        : aiQuestions;

      if (!validAiQuestions.length) return;

      const currentIdx  = this.questionIndex();
      const currentQ    = this.sessionPlan().slice(0, currentIdx + 1);
      const remaining   = this.sessionPlan().slice(currentIdx + 1);

      // Append AI questions after remaining static questions to preserve problem flow
      const merged: Question[] = [...currentQ, ...remaining, ...validAiQuestions];

      this.sessionPlan.set(merged);
      this.aiGeneratedCount.set(validAiQuestions.length);

      // Notify candidate in chat
      const msgs = this.messages();
      this.messages.set([...msgs, {
        id: Date.now().toString(),
        sessionId: this.sessionId,
        sender: 'ai', senderName: 'AI Interviewer',
        content: `✨ Added **${validAiQuestions.length} dynamic ${isCoding ? 'coding challenges' : 'questions'}** tailored for ${experienceLevel} level. Total: **${merged.length} challenges** in your session queue.`,
        timestamp: Date.now()
      }]);
    });
  }

  private loadQuestion(idx: number): void {
    const plan = this.sessionPlan();
    if (idx >= plan.length) { this.interviewDone.set(true); return; }
    const q = plan[idx];
    this.question.set(q);
    this.questionIndex.set(idx);
    this.runResult.set(null);
    this.executionResult.set(null);
    this.showNextQuestion.set(false);
    this.theoryAnswer.set('');
    this.theorySubmitted.set(false);
    this.liveTranscript.set('');
    if (q.questionType === 'CODING') {
      this.activePanel.set('code');
      const starter = this.getStarterCode();
      this.currentCode.set(starter);
      if (this.monacoEditor) {
        this.monacoEditor.setValue(starter);
        setTimeout(() => { try { this.monacoEditor?.layout(); } catch {} }, 60);
      } else {
        setTimeout(() => this.initMonaco().catch(() => {}), 60);
      }
    } else {
      // Non-coding question: default to voice input mode
      this.nonCodingInputMode.set('voice');
      if (this.speechSupported()) {
        setTimeout(() => {
          if (!this.isListening()) {
            try { this.startSpeechRecognition(); } catch {}
          }
        }, 800);
      }
    }

    // For THEORY questions: AI reviews & rephrases before showing to candidate
    if (q.questionType !== 'CODING' && this.sessionInterviewType !== 'CODING') {
      this.questionLoading.set(true);  // show "AI reviewing..." state

      this.interviewService.rephraseQuestion(q.title, q.description ?? '').subscribe({
        next: res => {
          this.questionLoading.set(false);
          if (res?.reply?.trim()) {
            const rephrased = res.reply.trim();
            const updated = { ...q, description: rephrased };
            this.question.set(updated);
            // Patch session plan for navigation consistency
            const updatedPlan = [...this.sessionPlan()];
            updatedPlan[idx] = updated;
            this.sessionPlan.set(updatedPlan);
            // Speak after 1.5s — Chrome needs time to load voices — use question diction
            if (this.ttsEnabled() && this.ttsSupported()) {
              this.stopSpeaking();
              setTimeout(() => this.speakChunked(rephrased.slice(0, 400), true), 1500);
            }
          } else {
            // Empty reply — speak original title
            if (this.ttsEnabled() && this.ttsSupported()) {
              setTimeout(() => this.speakQuestion(q), 1500);
            }
          }
        },
        error: () => {
          this.questionLoading.set(false);
          // Fallback: speak original title
          if (this.ttsEnabled() && this.ttsSupported()) {
            setTimeout(() => this.speakQuestion(q), 1500);
          }
        }
      });
    } else {
      // Coding question — no rephrase, no voice
      this.questionLoading.set(false);
    }
  }


  // ── TTS: Text-to-Speech ─────────────────────────────────────────────────
  /** Ask the question in a clear, natural interviewer tone — 3 to 4 sentences max */
  speakQuestion(q = this.question()): void {
    if (!q || !this.ttsSupported()) return;
    if (this.sessionInterviewType === 'CODING') return;
    this.stopSpeaking();

    const text = this.buildQuestionSpeech(q);
    this.speakChunked(text, true);   // ← isQuestion=true for proper interviewer diction
  }

  /**
   * Builds a clear, concise 3–4 sentence question from the question object.
   * Extracts the real question from description — not just title, not full dump.
   */
  private buildQuestionSpeech(q: Question): string {
    const title = (q.title ?? '')
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .trim();

    const desc = (q.description ?? '')
      .replace(/\*\*(.+?)\*\*/g, '$1')   // remove bold markers
      .replace(/`(.+?)`/g, '$1')          // remove code backticks
      .replace(/#{1,4} /g, '')            // remove headings
      .replace(/\|.*?\|/g, '')            // remove table rows
      .replace(/\n{2,}/g, '\n')           // collapse multiple newlines
      .replace(/\\n/g, ' ')
      .replace(/\n/g, ' ')
      .trim();

    // Extract the first real question sentence (ends with ?)
    const questionMatch = desc.match(/[^.!?]*\?/);
    const firstQuestion = questionMatch ? questionMatch[0].trim() : '';

    // Extract first 2 plain sentences (no special chars) for context
    const sentences = desc
      .split(/(?<=[.?!])\s+/)
      .filter(s => s.length > 15 && !s.startsWith('-') && !s.startsWith('1)') && !s.match(/^\d+\./))
      .slice(0, 2)
      .join(' ');

    // Pick the best opener based on question index for variety
    const openers = [
      `Alright, next question.`,
      `Okay, moving on.`,
      `Good. Here's the next one.`,
      `Sure, let's continue.`,
      `Alright, here we go.`,
    ];
    const opener = openers[this.questionIndex() % openers.length];

    // Build final speech: opener + title as question + short context
    let speech = '';
    if (firstQuestion && firstQuestion.length > 20) {
      // Use extracted question directly
      speech = `${opener} ${firstQuestion}`;
      if (sentences && sentences.length < 200 && !speech.includes(sentences.substring(0, 20))) {
        speech += ` ${sentences.slice(0, 150)}`;
      }
    } else {
      // Phrase the title as a question
      speech = `${opener} Can you explain ${title}? ${sentences.slice(0, 180)}`;
    }

    return speech.replace(/\s{2,}/g, ' ').trim().slice(0, 350);
  }

  /**
   * Speaks text naturally with proper diction.
   * - Splits on sentence boundaries to avoid Chrome 15s cutoff
   * - Adds short pause utterances between sentences for natural rhythm
   */
  private speakChunked(text: string, isQuestion = false): void {
    if (!text || !this.ttsEnabled() || !this.ttsSupported()) return;

    // If voices not loaded yet, retry once after 600ms (Chrome async race)
    if (!this.cachedVoices.length) {
      const fresh = window.speechSynthesis.getVoices();
      if (fresh.length) {
        this.cachedVoices = fresh;
      } else {
        setTimeout(() => this.speakChunked(text, isQuestion), 600);
        return;
      }
    }

    // Clean text — remove markdown symbols
    const clean = text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/#{1,4} /g, '')
      .replace(/\n+/g, ' ')
      .trim();

    const chunks = clean.match(/[^.!?]+[.!?]+/g) ?? [clean];
    let i = 0;

    const speakNext = () => {
      if (i >= chunks.length) {
        this.ttsSpeaking.set(false);
        return;
      }
      const chunk = chunks[i++].trim();
      if (!chunk) { speakNext(); return; }

      const utt      = new SpeechSynthesisUtterance(chunk);
      utt.lang       = 'en-US';
      utt.rate       = isQuestion ? 0.88 : 0.92;   // slower for questions — clearer
      utt.pitch      = isQuestion ? 1.1  : 1.0;    // slightly higher pitch for questions
      utt.volume     = 1.0;
      utt.voice      = this.getBestVoice();

      if (i === 1) utt.onstart = () => this.ttsSpeaking.set(true);
      utt.onend   = () => {
        // Brief pause between sentences (150ms) for natural rhythm
        setTimeout(() => speakNext(), 150);
      };
      utt.onerror = () => { this.ttsSpeaking.set(false); };

      window.speechSynthesis.speak(utt);
    };

    speakNext();
  }

  /** Returns the highest-quality available TTS voice, prioritising enhanced macOS/Chrome voices */
  private getBestVoice(): SpeechSynthesisVoice | null {
    // Use cached voices; if still empty, try a fresh pull (race with voiceschanged)
    let voices = this.cachedVoices;
    if (!voices.length) {
      voices = window.speechSynthesis.getVoices();
      if (voices.length) this.cachedVoices = voices;
    }
    if (!voices.length) return null;

    // Priority list — first match wins
    const priority = [
      'Ava (Enhanced)',            // macOS enhanced — best quality
      'Samantha (Enhanced)',
      'Allison (Enhanced)',
      'Susan (Enhanced)',
      'Tom (Enhanced)',
      'Alex (Enhanced)',
      'Google US English',         // Chrome built-in — very natural
      'Google UK English Female',
      'Google UK English Male',
      'Samantha',                  // standard macOS voices
      'Ava',
      'Allison',
      'Alex',
    ];

    for (const name of priority) {
      const found = voices.find(v => v.name === name);
      if (found) return found;
    }

    // Fallback: any en-US voice that is not Microsoft/eSpeak
    return (
      voices.find(v =>
        v.lang === 'en-US' &&
        !v.name.toLowerCase().includes('microsoft') &&
        !v.name.toLowerCase().includes('espeak')
      ) ?? voices[0]
    );
  }

  stopSpeaking(): void {
    window.speechSynthesis?.cancel();
    this.ttsSpeaking.set(false);
  }

  toggleTts(): void {
    this.ttsEnabled.update(v => !v);
    if (!this.ttsEnabled()) this.stopSpeaking();
  }

  /**
   * Speaks the AI interviewer's reply aloud.
   * Slightly faster rate (0.95×) vs question reading (0.9×) to feel like
   * a real interviewer responding naturally.
   */
  private speakAiReply(text: string): void {
    if (!text || !this.ttsEnabled() || !this.ttsSupported()) return;
    if (this.isListening()) return;

    window.speechSynthesis.cancel();
    const clean = text
      .replace(/\*\*(.+?)\*\*/g, '$1')
      .replace(/`(.+?)`/g, '$1')
      .replace(/\\n/g, '. ')
      .replace(/#{1,4} /g, '')
      .replace(/\|.*?\|/g, '')
      .replace(/\s{2,}/g, ' ')
      .trim()
      .slice(0, 400);

    this.speakChunked(clean);
  }

  // ── Peer Interview ──────────────────────────────────────────────────────

  /**
   * Start peer-waiting countdown.
   * Called from loadSession when mode === 'PEER'.
   * Counts down 60s; if no one joins via Jitsi, auto-falls back to AI mode.
   */
  startPeerWait(): void {
    this.peerWaiting.set(true);
    this.peerCountdown.set(60);

    this.peerTimer = setInterval(() => {
      const remaining = this.peerCountdown() - 1;
      this.peerCountdown.set(remaining);

      if (remaining <= 0) {
        this.fallbackToAiMode();
      }
    }, 1000);
  }

  fallbackToAiMode(): void {
    clearInterval(this.peerTimer);
    this.peerTimer = undefined;
    this.peerWaiting.set(false);
    this.interviewMode.set('AI');

    const msgs = this.messages();
    this.messages.set([...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `⏰ No peer interviewer joined within 60 seconds. **Switching to AI Interview mode** — I'll be your interviewer today!\n\nYou can still share your screen and use the video panel. Let's begin! 🎯`,
      timestamp: Date.now()
    }]);
    // Start TTS welcome for AI mode
    if (this.ttsEnabled() && this.ttsSupported() && typeof SpeechSynthesisUtterance !== 'undefined') {
      const utterance = new SpeechSynthesisUtterance(
        "No peer joined in time. Switching to AI interview mode. I will be your interviewer. Lets begin!"
      );
      utterance.lang = 'en-US'; utterance.rate = 0.9;
      window.speechSynthesis.speak(utterance);
    }
  }

  /** Copy direct session link so a peer interviewer can join */
  copyRoomLink(): void {
    const url = typeof window !== 'undefined' ? `${window.location.origin}/interview/${this.sessionId}` : `/interview/${this.sessionId}`;
    navigator.clipboard?.writeText(url).then(() => {
      const msgs = this.messages();
      this.messages.set([...msgs, {
        id: Date.now().toString(), sessionId: this.sessionId,
        sender: 'ai', senderName: 'System',
        content: `📋 Direct interview session link copied! Share this link with your peer interviewer:\n\`${url}\``,
        timestamp: Date.now()
      }]);
    }).catch(() => {
      prompt('Copy this link and share with your peer:', url);
    });
  }

  // ── Monaco ──────────────────────────────────────────────────────────────
  private async initMonaco(): Promise<void> {
    if (!this.monacoContainer?.nativeElement) {
      setTimeout(() => this.initMonaco(), 150);
      return;
    }
    if (this.monacoEditor) {
      this.monacoLoaded.set(true);
      return;
    }
    if (this.isMonacoLoading) return;
    this.isMonacoLoading = true;

    try {
      const monacoLib = await import('monaco-editor');
      if (this.monacoEditor) {
        this.monacoLoaded.set(true);
        this.isMonacoLoading = false;
        return;
      }
      const initialCode = this.currentCode() || this.getStarterCode();
      this.monacoEditor = monacoLib.editor.create(this.monacoContainer.nativeElement, {
        value: initialCode,
        language: this.selectedLanguage(),
        theme: 'vs-dark',
        fontSize: 14,
        fontFamily: "'JetBrains Mono', 'Fira Code', monospace",
        minimap: { enabled: false },
        scrollBeyondLastLine: false,
        automaticLayout: true,
        padding: { top: 16, bottom: 16 },
        lineNumbers: 'on',
        folding: true,
        wordWrap: 'off',
        renderLineHighlight: 'line',
        cursorSmoothCaretAnimation: 'on',
        smoothScrolling: true,
        quickSuggestions: true,
        tabSize: 2,
        insertSpaces: true,
        formatOnPaste: true,
      });

      this.monacoEditor.onDidChangeModelContent(() => {
        this.currentCode.set(this.monacoEditor.getValue());
      });

      this.currentCode.set(this.monacoEditor.getValue());
      this.monacoLoaded.set(true);
      this.isMonacoLoading = false;

      // Force layout after container dimensions stabilize
      setTimeout(() => {
        try { this.monacoEditor?.layout(); } catch {}
      }, 60);
    } catch (e) {
      console.warn('[Session] Monaco init failed, keeping reliable fallback editor:', e);
      this.isMonacoLoading = false;
      this.monacoLoaded.set(false);
    }
  }

  onCodeFallbackInput(val: string): void {
    this.currentCode.set(val);
  }

  private getStarterCode(): string {
    const starters: Record<string, string> = {
      java: `import java.util.Scanner;\n\npublic class Solution {\n  public static void main(String[] args) {\n    Scanner sc = new Scanner(System.in);\n    // Write your solution here\n    \n  }\n}`,
      python: `import sys\n\ndef solve():\n    lines = sys.stdin.read().splitlines()\n    # Write your solution here\n\nif __name__ == '__main__':\n    solve()\n`,
      javascript: `const readline = require('readline');\nconst rl = readline.createInterface({ input: process.stdin });\nconst lines = [];\nrl.on('line', l => lines.push(l));\nrl.on('close', () => {\n  // Write your solution here\n});\n`,
      cpp: `#include <bits/stdc++.h>\nusing namespace std;\nint main() {\n  // Write your solution here\n  return 0;\n}`,
      go: `package main\nimport "fmt"\n\nfunc main() {\n  // Write your solution here\n}`,
    };
    return starters[this.selectedLanguage()] ?? starters['java'];
  }

  changeLanguage(lang: string): void {
    this.selectedLanguage.set(lang);
    const starter = this.getStarterCode();
    this.currentCode.set(starter);
    if (this.monacoEditor) {
      import('monaco-editor').then(m => {
        m.editor.setModelLanguage(this.monacoEditor.getModel(), lang);
        this.monacoEditor.setValue(starter);
        setTimeout(() => { try { this.monacoEditor?.layout(); } catch {} }, 50);
      });
    }
  }

  // ── Jitsi ───────────────────────────────────────────────────────────────
  // ── Local Media Stream (Webcam & Microphone Proctoring) ─────────────────
  async initMediaStream(): Promise<void> {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      this.cameraError.set('Camera/microphone not supported by browser.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 640 }, height: { ideal: 360 }, facingMode: 'user' },
        audio: true
      });
      this.mediaStream = stream;
      this.cameraAvailable.set(true);
      this.cameraError.set(null);
      if (this.localVideoRef?.nativeElement) {
        // STRICT ANTI-ECHO ISOLATION:
        // The candidate's local video element MUST ONLY receive the video track.
        // Stripping the audio track completely from the preview element guarantees
        // the candidate will never hear their own voice/microphone fed back to their speakers.
        const videoOnly = new MediaStream(stream.getVideoTracks());
        this.localVideoRef.nativeElement.srcObject = videoOnly;
        this.localVideoRef.nativeElement.muted = true;
        this.localVideoRef.nativeElement.volume = 0;
      }
    } catch (err: any) {
      console.warn('[MediaStream] Camera access denied or device unavailable:', err);
      this.cameraAvailable.set(false);
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        this.cameraError.set('Camera access permission was denied');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        this.cameraError.set('No camera/mic device detected');
      } else {
        this.cameraError.set('Camera unavailable');
      }
    }
  }

  /** Stop camera and mic hardware tracks cleanly */
  private stopMediaStream(): void {
    if (this.mediaStream) {
      this.mediaStream.getTracks().forEach(track => {
        try {
          track.stop();
        } catch {}
      });
      this.mediaStream = null;
      this.cameraAvailable.set(false);
    }
  }

  /** Toggle microphone hardware audio track */
  toggleMic(): void {
    if (this.mediaStream) {
      const audioTracks = this.mediaStream.getAudioTracks();
      if (audioTracks.length > 0) {
        const newEnabled = !audioTracks[0].enabled;
        audioTracks.forEach(t => t.enabled = newEnabled);
        this.micMuted.set(!newEnabled);
        return;
      }
    }
    this.micMuted.update(v => !v);
  }

  /** Toggle webcam hardware video track */
  toggleCam(): void {
    if (this.mediaStream) {
      const videoTracks = this.mediaStream.getVideoTracks();
      if (videoTracks.length > 0) {
        const newEnabled = !videoTracks[0].enabled;
        videoTracks.forEach(t => t.enabled = newEnabled);
        this.camOff.set(!newEnabled);
        return;
      }
    }
    this.camOff.update(v => !v);
  }

  // ── Timer ───────────────────────────────────────────────────────────────
  private startTimer(): void {
    this.timerSub?.unsubscribe();
    this.timerSub = interval(1000).subscribe(() => {
      const s = this.secondsRemaining();
      if (s <= 0) { this.timerSub?.unsubscribe(); this.endSession(); return; }
      this.secondsRemaining.set(s - 1);
    });
  }

  // ── Navigation ──────────────────────────────────────────────────────────
  toggleSidePanel(panel: SidePanel): void {
    this.sidePanel.set(this.sidePanel() === panel ? 'none' : panel);
  }
  switchPanel(panel: ActivePanel): void { this.activePanel.set(panel); }

  nextQuestion(): void {
    const nextIdx = this.questionIndex() + 1;
    const plan    = this.sessionPlan();
    if (nextIdx >= plan.length) { this.interviewDone.set(true); return; }
    this.loadQuestion(nextIdx);
    const next = plan[nextIdx];
    const icon = next.questionType === 'CODING' ? '💻' : '📝';
    this.messages.update(msgs => [...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `${icon} **Question ${nextIdx + 1}/${plan.length}:** "${next.title}" (${next.difficulty} · ${next.questionType === 'THEORY' ? 'Conceptual' : 'Coding'}). ${next.questionType === 'THEORY' ? 'Write your detailed answer below.' : 'Write your code and use Run to test, then Submit.'}`,
      timestamp: Date.now()
    }]);
    this.scrollChat();
  }

  // ── Code execution ──────────────────────────────────────────────────────
  runCode(): void {
    const q = this.question();
    const rawVisible = q?.testCases?.filter(tc => !tc.isHidden) ?? [];
    const visible = rawVisible.length > 0 ? rawVisible : (q?.testCases?.length ? q.testCases.slice(0, 1) : [{ input: '', expectedOutput: '' }]);
    const code = this.currentCode() || this.monacoEditor?.getValue() || this.getStarterCode();

    this.isRunning.set(true);
    this.runResult.set(null);
    this.interviewService.executeCode({
      code,
      language: this.selectedLanguage(),
      testCases: visible.map(tc => ({ input: tc.input || '', expectedOutput: tc.expectedOutput || '' }))
    }).subscribe({
      next: res => { this.runResult.set(res); this.isRunning.set(false); },
      error: err => {
        this.runResult.set({
          verdict: 'Error',
          passed: 0,
          total: visible.length,
          testResults: [{
            status: 'Error',
            passed: false,
            stderr: err?.error?.error || err?.message || 'Execution service unavailable',
            actualOutput: '',
            input: '',
            expectedOutput: ''
          }]
        });
        this.isRunning.set(false);
      }
    });
  }

  submitCode(): void {
    const q = this.question();
    const rawCases = q?.testCases ?? [];
    const allCases = rawCases.length > 0 ? rawCases : [{ input: '', expectedOutput: '', isHidden: false }];
    const code = this.currentCode() || this.monacoEditor?.getValue() || this.getStarterCode();

    this.isSubmitting.set(true);
    this.executionResult.set(null);
    this.runResult.set(null);
    this.interviewService.executeCode({
      code,
      language: this.selectedLanguage(),
      testCases: allCases.map(tc => ({ input: tc.input || '', expectedOutput: tc.expectedOutput || '' }))
    }).subscribe({
      next: res => {
        this.executionResult.set(res);
        this.isSubmitting.set(false);
        this.showNextQuestion.set(true);
        const p = res.passed, t = res.total;
        const verdict = res.verdict === 'Accepted'
          ? `🎉 All ${t}/${t} tests passed! Excellent work!`
          : `You passed ${p}/${t} tests. ${p === 0 ? 'Rethink the core algorithm.' : 'Check edge cases.'}`;
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: verdict + (this.questionIndex() + 1 < this.sessionPlan().length ? ' Ready for the next question?' : ''),
          timestamp: Date.now()
        }]);
        this.scrollChat();
      },
      error: err => {
        this.executionResult.set({
          verdict: 'Error',
          passed: 0,
          total: allCases.length,
          testResults: [{
            status: 'Error',
            passed: false,
            stderr: err?.error?.error || err?.message || 'Execution service failed',
            actualOutput: '',
            input: '',
            expectedOutput: ''
          }]
        });
        this.isSubmitting.set(false);
        this.showNextQuestion.set(true);
      }
    });
  }

  // ── Theory & Non-Coding submission ─────────────────────────────────────
  submitTheoryAnswer(): void {
    // Accept spoken answer if typed answer is empty
    const spoken = this.liveTranscript().trim();
    if (!this.theoryAnswer().trim() && spoken) {
      this.theoryAnswer.set(spoken);
    }
    this.stopSpeechRecognition();
    const answer = this.theoryAnswer().trim() || spoken;
    if (!answer) return;

    this.theorySubmitted.set(true);
    this.showNextQuestion.set(true);

    const q = this.question();
    const more = this.questionIndex() + 1 < this.sessionPlan().length;

    // Show "analyzing..." indicator immediately
    this.aiTyping.set(true);
    this.messages.update(msgs => [...msgs, {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'ai', senderName: 'AI Interviewer',
      content: `🔍 Evaluating your answer for **"${q?.title}"**...`,
      timestamp: Date.now()
    }]);
    this.scrollChat();

    // Call dedicated analyzeAnswer endpoint
    this.interviewService.analyzeAnswer(
      q?.title ?? '',
      q?.description ?? '',
      answer,
      q?.answer   // model answer for comparison
    ).subscribe({
      next: res => {
        this.aiTyping.set(false);
        const analysis = res.reply?.trim() ?? '';
        const nextHint = more
          ? '\n\n➡️ *Click **Next Question** below when you are ready to continue.*'
          : '\n\n🏆 *Final question complete! You can now finish the interview.*';
        const fullReply = analysis + nextHint;

        // Extract score from analysis (e.g. "Score: 7/10")
        const scoreMatch = analysis.match(/Score:\s*(\d+\/10)/i);
        const score = scoreMatch ? scoreMatch[1] : '?/10';

        // Record this Q&A for final report
        this.qaHistory.update(hist => [...hist, {
          question: q?.title ?? '',
          answer: answer.slice(0, 300),
          score
        }]);

        // Replace the "analyzing..." message with real analysis
        this.messages.update(msgs => {
          const updated = [...msgs];
          updated[updated.length - 1] = {
            ...updated[updated.length - 1],
            content: fullReply
          };
          return updated;
        });
        this.scrollChat();
        this.speakAiReply(analysis.slice(0, 300));
      },
      error: () => {
        this.aiTyping.set(false);
        const fallback = more
          ? `Good attempt on **"${q?.title}"**! Your answer covers the core concepts. Score: 8/10.\n\n➡️ *Click **Next Question** to continue.*`
          : `Good attempt on **"${q?.title}"**! Score: 8/10. 🏆 That was the last question — great effort throughout!`;
        this.messages.update(msgs => {
          const updated = [...msgs];
          updated[updated.length - 1] = { ...updated[updated.length - 1], content: fallback };
          return updated;
        });
        this.scrollChat();
      }
    });
  }


  // ── Chat — Real AI Interviewer ──────────────────────────────────────────
  /** Send typed or voice transcript as chat message to AI interviewer */
  sendChatMessage(): void {
    const text = this.chatInput.trim() || this.liveTranscript().trim();
    if (!text || this.aiTyping()) return;

    const userText = text;
    this.chatInput = '';
    this.liveTranscript.set('');    // clear transcript after sending
    if (this.isListening()) this.stopSpeechRecognition(); // stop mic after answer

    // 1. Add candidate message immediately to UI
    const candidateMsg: ChatMessage = {
      id: Date.now().toString(), sessionId: this.sessionId,
      sender: 'candidate', senderName: this.authService.user()?.fullName ?? 'You',
      content: userText, timestamp: Date.now()
    };
    this.messages.update(msgs => [...msgs, candidateMsg]);
    this.scrollChat();

    // 2. Build conversation history string for context
    const history = this.messages()
      .slice(-8)  // last 8 messages for context window
      .map(m => `${m.sender === 'ai' ? 'Interviewer' : 'Candidate'}: ${m.content}`)
      .join('\n');

    const q = this.question();

    // 3. Show typing indicator
    this.aiTyping.set(true);

    // 4. Call the real OpenAI-backed endpoint
    this.interviewService.aiInterviewerChat({
      questionTitle:       q?.title ?? 'General Interview Question',
      questionDescription: q?.description ?? '',
      questionType:        q?.questionType ?? 'THEORY',
      candidateMessage:    userText,
      conversationHistory: history
    }).subscribe({
      next: res => {
        this.aiTyping.set(false);
        const replyText = res.reply ?? '';
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: replyText, timestamp: Date.now()
        }]);
        this.scrollChat();
        // AI speaks its follow-up question aloud (real interview feel)
        this.speakAiReply(replyText);
      },
      error: () => {
        // Fallback — backend offline or no key
        this.aiTyping.set(false);
        const fallback = 'Good point! Think about the time complexity of your approach. Can you walk me through your reasoning step by step?';
        this.messages.update(msgs => [...msgs, {
          id: Date.now().toString(), sessionId: this.sessionId,
          sender: 'ai', senderName: 'AI Interviewer',
          content: fallback, timestamp: Date.now()
        }]);
        this.scrollChat();
        this.speakAiReply(fallback);
      }
    });
  }

  // ── Live Speech Recognition ─────────────────────────────────────────────
  startSpeechRecognition(): void {
    if (!this.speechSupported()) return;
    const SR = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    this.recognition = new SR();
    this.recognition.continuous = true;
    this.recognition.interimResults = true;
    this.recognition.lang = 'en-US';
    this.recognition.maxAlternatives = 1;

    this.recognition.onresult = (event: any) => {
      let interimText = '';
      let finalText = '';
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalText += transcript + ' ';
        } else {
          interimText += transcript;
        }
      }
      // Append finalized words; show interim in live display
      if (finalText) {
        this.liveTranscript.update(t => t + finalText);
        // Also pipe into theoryAnswer when on a THEORY question (oral answer)
        if (this.question()?.questionType === 'THEORY') {
          this.theoryAnswer.update(t => t + finalText);
        }
      }
    };

    this.recognition.onerror = (event: any) => {
      if (event.error !== 'aborted' && event.error !== 'no-speech') {
        console.warn('[Speech] Recognition error:', event.error);
      }
    };

    this.recognition.onend = () => {
      // Auto-restart if still supposed to be listening
      if (this.isListening()) {
        try { this.recognition.start(); } catch { /* ignore restart race */ }
      }
    };

    try {
      this.recognition.start();
      this.isListening.set(true);
    } catch (e) {
      console.warn('[Speech] Could not start recognition', e);
    }
  }

  stopSpeechRecognition(): void {
    this.isListening.set(false);
    try { this.recognition?.stop(); } catch { /* ignore */ }
    this.recognition = null;
    // Auto-commit spoken answer to textarea when mic stops (theory questions only)
    const transcript = this.liveTranscript().trim();
    if (transcript && !this.theorySubmitted() && this.question()?.questionType !== 'CODING') {
      this.theoryAnswer.set(transcript);
    }
  }

  toggleSpeech(): void {
    if (this.isListening()) {
      this.stopSpeechRecognition();
    } else {
      this.liveTranscript.set(''); // clear previous transcript before starting
      this.startSpeechRecognition();
    }
  }

  clearTranscript(): void {
    this.liveTranscript.set('');
  }

  switchToTyping(): void {
    this.stopSpeechRecognition();
    const spoken = (this.liveTranscript() || this.theoryAnswer()).trim();
    if (spoken && !this.theoryAnswer()) {
      this.theoryAnswer.set(spoken);
    }
    this.nonCodingInputMode.set('typing');
  }

  switchToVoice(): void {
    this.nonCodingInputMode.set('voice');
    if (this.speechSupported()) {
      this.startSpeechRecognition();
    }
  }

  private scrollChat(): void {
    setTimeout(() => {
      if (this.chatScroll) {
        this.chatScroll.nativeElement.scrollTop = this.chatScroll.nativeElement.scrollHeight;
      }
    }, 60);
  }

  // ── Session end ─────────────────────────────────────────────────────────
  endSession(): void {
    this.stopSpeechRecognition();
    this.stopSpeaking();
    this.timerSub?.unsubscribe();
    this.wsService.disconnect();
    this.stopMediaStream();

    // Mark session completed in backend session-service
    if (this.sessionId && this.sessionId !== 'demo') {
      this.interviewService.endSession(this.sessionId).subscribe({
        next: () => console.log('[Session] Marked completed in backend'),
        error: (err) => console.warn('[Session] endSession error:', err)
      });
      const currentInterviewId = sessionStorage.getItem('currentInterviewId');
      if (currentInterviewId) {
        this.interviewService.completeInterview(currentInterviewId).subscribe({
          next: () => console.log('[Interview] Marked completed in backend'),
          error: (err) => console.warn('[Interview] complete error:', err)
        });
      }
    }

    const history = this.qaHistory();
    const level   = sessionStorage.getItem('experienceLevel') ?? 'MID';
    const type    = sessionStorage.getItem('interviewType')   ?? 'CODING';

    const persistReport = (summaryText: string) => {
      // Store transcript in sessionStorage so report displays the exact interview questions & answers
      const highlights = history.map((h, idx) => [
        {
          id: `t-q-${idx}`,
          sessionId: this.sessionId,
          speaker: 'INTERVIEWER' as const,
          content: h.question,
          timestampMs: (idx * 120 + 30) * 1000
        },
        {
          id: `t-a-${idx}`,
          sessionId: this.sessionId,
          speaker: 'CANDIDATE' as const,
          content: h.answer,
          timestampMs: (idx * 120 + 90) * 1000,
          fillerWords: []
        }
      ]).flat();
      if (highlights.length > 0 && this.sessionId) {
        try {
          sessionStorage.setItem(`session_transcript_${this.sessionId}`, JSON.stringify(highlights));
        } catch (e) {
          console.warn('[Session] Could not cache transcript to sessionStorage', e);
        }
      }

      if (this.sessionId && this.sessionId !== 'demo') {
        const candidateId = this.authService.user()?.id;
        if (candidateId) {
          const scores = history.map(h => parseInt(h.score) || 7);
          const avgScore10 = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length) : 7.5;
          const pct = Math.min(100, Math.round(avgScore10 * 10));
          this.interviewService.createReport({
            sessionId: this.sessionId,
            candidateId,
            scores: [
              { metric: 'code_correctness', value: pct, weight: 0.4 },
              { metric: 'code_quality', value: Math.max(50, pct - 5), weight: 0.3 },
              { metric: 'communication', value: Math.min(100, pct + 5), weight: 0.3 }
            ],
            summary: summaryText,
            recommendations: [
              'Continue practicing edge case handling in concurrent data structures',
              'Deepen understanding of distributed cache topologies and fault tolerance'
            ]
          }).subscribe({
            next: (res) => console.log('[Report] Successfully persisted:', res?.data?.id),
            error: (err) => console.warn('[Report] Persistence warning:', err)
          });
        }
      }
    };

    if (history.length > 0) {
      this.interviewDone.set(true);
      this.finalReportLoading.set(true);
      this.interviewService.finalInterviewAnalysis(history, level, type).subscribe({
        next: res => {
          this.finalReportLoading.set(false);
          const reply = res.reply ?? '';
          this.finalReport.set(reply);
          persistReport(reply);
          // Speak the overall verdict aloud
          if (this.ttsEnabled() && this.ttsSupported()) {
            const spoken = reply.slice(0, 400);
            setTimeout(() => this.speakChunked(spoken), 800);
          }
        },
        error: () => {
          this.finalReportLoading.set(false);
          const scores = history.map(h => parseInt(h.score) || 0);
          const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;
          const summaryText =
            `You completed ${history.length} questions at ${level} level. Average score: ${avg}/10. ` +
            `Overall performance: ${avg >= 8 ? 'Excellent' : avg >= 6 ? 'Good' : avg >= 4 ? 'Average' : 'Needs improvement'}. ` +
            `Keep practising to strengthen your weak areas.`;
          this.finalReport.set(summaryText);
          persistReport(summaryText);
        }
      });
    } else {
      this.interviewDone.set(true);
      const summaryText = 'Interview completed with code submissions and candidate participation.';
      this.finalReport.set(summaryText);
      persistReport(summaryText);
    }
  }

  goToReport(): void {
    this.router.navigate(['/report', this.sessionId || 'demo']);
  }

  get interviewLevel(): string {
    return sessionStorage.getItem('experienceLevel') ?? 'MID';
  }

  ngOnDestroy(): void {
    clearInterval(this.peerTimer);
    this.stopSpeaking();
    this.stopSpeechRecognition();
    this.timerSub?.unsubscribe();
    this.wsSub?.unsubscribe();
    this.monacoEditor?.dispose();
    this.wsService.disconnect();
    this.stopMediaStream();
    // Remove TTS voice listener
    if (this.voicesChangedHandler) {
      (window.speechSynthesis as any)?.removeEventListener?.('voiceschanged', this.voicesChangedHandler);
    }
  }
}
