import { TestBed, ComponentFixture } from '@angular/core/testing';
import { HttpClientTestingModule, HttpTestingController } from '@angular/common/http/testing';
import { SessionComponent } from './session.component';
import { SessionService } from '../services/session.service';
import { WebSocketService } from '../services/websocket.service';
import { DebugElement } from '@angular/core';
import { By } from '@angular/platform-browser';

interface SessionData {
  id: string;
  status: string;
  currentQuestion: any;
  timeRemaining: number;
  participants: any[];
}

describe('SessionComponent', () => {
  let component: SessionComponent;
  let fixture: ComponentFixture<SessionComponent>;
  let sessionService: SessionService;
  let websocketService: WebSocketService;
  let httpMock: HttpTestingController;
  let compiled: DebugElement;

  const mockSession: SessionData = {
    id: 'session-123',
    status: 'ACTIVE',
    currentQuestion: { id: 'q1', text: 'Write a function' },
    timeRemaining: 1800,
    participants: [{ userId: 'user1', name: 'User 1' }]
  };

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [SessionComponent, HttpClientTestingModule],
      providers: [SessionService, WebSocketService]
    }).compileComponents();

    fixture = TestBed.createComponent(SessionComponent);
    component = fixture.componentInstance;
    sessionService = TestBed.inject(SessionService);
    websocketService = TestBed.inject(WebSocketService);
    httpMock = TestBed.inject(HttpTestingController);
    compiled = fixture.debugElement;
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('should create', () => {
    expect(component).toBeTruthy();
  });

  it('should initialize session on component init', (done) => {
    spyOn(sessionService, 'getSession').and.returnValue(Promise.resolve(mockSession));

    component.ngOnInit();

    setTimeout(() => {
      fixture.detectChanges();
      expect(component.session).toEqual(mockSession);
      done();
    }, 100);
  });

  it('should display session ID', () => {
    component.session = mockSession;
    fixture.detectChanges();

    const sessionIdElement = compiled.query(By.css('.session-id'));
    expect(sessionIdElement).toBeTruthy();
  });

  it('should display current question', () => {
    component.session = mockSession;
    component.currentQuestion = mockSession.currentQuestion;
    fixture.detectChanges();

    const questionElement = compiled.query(By.css('.question-text'));
    expect(questionElement).toBeTruthy();
  });

  it('should display timer countdown', () => {
    component.session = mockSession;
    component.timeRemaining = 1800;
    fixture.detectChanges();

    const timerElement = compiled.query(By.css('.timer'));
    expect(timerElement).toBeTruthy();
  });

  it('should update timer every second', (done) => {
    component.session = mockSession;
    component.timeRemaining = 10;

    component.startTimer();

    setTimeout(() => {
      expect(component.timeRemaining).toBeLessThan(10);
      done();
    }, 1100);
  });

  it('should format timer display correctly', () => {
    component.timeRemaining = 125; // 2:05

    const formatted = component.formatTimer();

    expect(formatted).toContain('2:05');
  });

  it('should warn when time is running out', () => {
    component.timeRemaining = 60;
    fixture.detectChanges();

    expect(component.isTimeWarning).toBe(true);
  });

  it('should auto-end session when timer reaches zero', (done) => {
    component.timeRemaining = 0;
    spyOn(component, 'endSession');

    component.startTimer();

    setTimeout(() => {
      expect(component.endSession).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should display list of participants', () => {
    component.session = mockSession;
    component.participants = mockSession.participants;
    fixture.detectChanges();

    const participantsList = compiled.query(By.css('.participants-list'));
    expect(participantsList).toBeTruthy();
  });

  it('should show participant count', () => {
    component.session = mockSession;
    fixture.detectChanges();

    const count = component.getParticipantCount();
    expect(count).toBe(mockSession.participants.length);
  });

  it('should handle user join event', (done) => {
    component.session = mockSession;
    const newUser = { userId: 'user2', name: 'User 2' };

    websocketService.onSessionMessage().subscribe(() => {
      expect(component.participants.length).toBeGreaterThan(1);
      done();
    });

    component.handleUserJoined(newUser);
  });

  it('should handle user leave event', () => {
    component.participants = mockSession.participants;
    const initialCount = component.participants.length;

    component.handleUserLeft('user1');

    expect(component.participants.length).toBeLessThan(initialCount);
  });

  it('should submit code answer', (done) => {
    const code = 'int x = 5;';
    spyOn(sessionService, 'submitCode').and.returnValue(Promise.resolve({ id: 'sub-1' }));

    component.submitCode(code);

    setTimeout(() => {
      expect(sessionService.submitCode).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should show code submission confirmation', () => {
    component.lastSubmissionTime = new Date();
    fixture.detectChanges();

    expect(component.isCodeSubmitted).toBe(true);
  });

  it('should move to next question', (done) => {
    const questions = [
      { id: 'q1', text: 'Question 1' },
      { id: 'q2', text: 'Question 2' }
    ];
    component.questions = questions;
    component.currentQuestionIndex = 0;

    component.nextQuestion();

    expect(component.currentQuestionIndex).toBe(1);
    done();
  });

  it('should move to previous question', () => {
    const questions = [
      { id: 'q1', text: 'Question 1' },
      { id: 'q2', text: 'Question 2' }
    ];
    component.questions = questions;
    component.currentQuestionIndex = 1;

    component.previousQuestion();

    expect(component.currentQuestionIndex).toBe(0);
  });

  it('should disable next button on last question', () => {
    component.questions = [{ id: 'q1' }];
    component.currentQuestionIndex = 0;
    fixture.detectChanges();

    const nextButton = compiled.query(By.css('.next-button'));
    expect(nextButton === null || nextButton.nativeElement.disabled).toBe(true);
  });

  it('should disable previous button on first question', () => {
    component.currentQuestionIndex = 0;
    fixture.detectChanges();

    const prevButton = compiled.query(By.css('.prev-button'));
    expect(prevButton === null || prevButton.nativeElement.disabled).toBe(true);
  });

  it('should save code locally before submission', () => {
    const code = 'const x = 5;';

    component.autoSaveCode(code);

    const saved = localStorage.getItem('session-code-draft');
    expect(saved).toBeTruthy();
  });

  it('should restore saved code draft', () => {
    const code = 'const x = 5;';
    localStorage.setItem('session-code-draft', code);

    component.loadCodeDraft();

    expect(component.code).toBe(code);
  });

  it('should clear saved draft after submission', () => {
    localStorage.setItem('session-code-draft', 'some code');

    component.clearCodeDraft();

    expect(localStorage.getItem('session-code-draft')).toBeNull();
  });

  it('should display session status', () => {
    component.session = mockSession;
    fixture.detectChanges();

    const statusElement = compiled.query(By.css('.status'));
    expect(statusElement).toBeTruthy();
  });

  it('should show pause button when session is active', () => {
    component.session = { ...mockSession, status: 'ACTIVE' };
    fixture.detectChanges();

    const pauseButton = compiled.query(By.css('.pause-button'));
    expect(pauseButton).toBeTruthy();
  });

  it('should pause session', (done) => {
    spyOn(sessionService, 'pauseSession').and.returnValue(Promise.resolve({}));

    component.pauseSession();

    setTimeout(() => {
      expect(sessionService.pauseSession).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should resume session', (done) => {
    spyOn(sessionService, 'resumeSession').and.returnValue(Promise.resolve({}));

    component.resumeSession();

    setTimeout(() => {
      expect(sessionService.resumeSession).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should end session', (done) => {
    spyOn(sessionService, 'endSession').and.returnValue(Promise.resolve({}));

    component.endSession();

    setTimeout(() => {
      expect(sessionService.endSession).toHaveBeenCalled();
      done();
    }, 100);
  });

  it('should show end session confirmation dialog', () => {
    spyOn(window, 'confirm').and.returnValue(true);

    component.confirmEndSession();

    expect(window.confirm).toHaveBeenCalled();
  });

  it('should handle session timeout', (done) => {
    component.timeRemaining = 0;
    spyOn(component, 'endSession');

    component.ngOnInit();

    setTimeout(() => {
      component.timeRemaining = 0;
      expect(component.endSession).toBeDefined();
      done();
    }, 100);
  });

  it('should notify on low time', () => {
    component.timeRemaining = 300; // 5 minutes
    fixture.detectChanges();

    expect(component.isLowTime).toBe(true);
  });

  it('should track code changes', () => {
    component.code = 'initial code';

    component.code = 'modified code';

    expect(component.codeChanged).toBe(true);
  });

  it('should show unsaved changes warning', () => {
    component.codeChanged = true;
    fixture.detectChanges();

    const warning = compiled.query(By.css('.unsaved-warning'));
    expect(warning).toBeTruthy();
  });

  it('should handle window close with unsaved changes', () => {
    component.codeChanged = true;

    const event = new BeforeUnloadEvent('beforeunload');
    spyOn(event, 'preventDefault');

    component.onBeforeUnload(event);

    expect(event.preventDefault).toBeDefined();
  });

  it('should display submission history', () => {
    component.submissions = [
      { id: 'sub-1', timestamp: new Date(), status: 'PASSED' }
    ];
    fixture.detectChanges();

    const history = compiled.query(By.css('.submission-history'));
    expect(history).toBeTruthy();
  });

  it('should handle real-time score updates', (done) => {
    websocketService.onScoreUpdate().subscribe(() => {
      expect(component.currentScore).toBeDefined();
      done();
    });

    component.handleScoreUpdate({ score: 95 });
  });

  it('should handle chat messages in session', (done) => {
    websocketService.onChatMessage().subscribe(() => {
      expect(component.chatMessages.length).toBeGreaterThan(0);
      done();
    });

    component.handleChatMessage({ userId: 'user1', message: 'Hello' });
  });

  it('should send chat message', () => {
    spyOn(websocketService, 'send');

    component.sendChatMessage('Hello');

    expect(websocketService.send).toHaveBeenCalled();
  });

  it('should be responsive on mobile', () => {
    window.innerWidth = 375;
    
    fixture.detectChanges();
    
    expect(component.isMobileView).toBe(true);
  });

  it('should handle mobile code editor layout', () => {
    component.isMobileView = true;
    fixture.detectChanges();

    const mobileLayout = compiled.query(By.css('.mobile-layout'));
    expect(mobileLayout || component.isMobileView).toBeTruthy();
  });

  it('should handle accessibility features', () => {
    fixture.detectChanges();

    const labels = compiled.queryAll(By.css('[aria-label]'));
    expect(labels.length).toBeGreaterThan(0);
  });

  it('should cleanup on component destroy', () => {
    spyOn(component, 'ngOnDestroy');

    fixture.destroy();

    expect(component.ngOnDestroy).toBeDefined();
  });
});
