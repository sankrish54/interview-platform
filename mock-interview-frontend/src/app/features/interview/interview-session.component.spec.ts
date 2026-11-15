import { InterviewSessionComponent } from './interview-session.component';
import { of, throwError } from 'rxjs';

describe('InterviewSessionComponent', () => {
  let service: any; let ws: any; let router: any; let component: InterviewSessionComponent;
  const route = { snapshot: { paramMap: { get: vi.fn(() => 's1') } } } as any;
  const auth = { user: () => ({ fullName: 'Candidate' }) } as any;
  const coding = { id: 'q1', title: 'Two Sum', description: 'Find two values', difficulty: 'EASY', category: 'CODING', questionType: 'CODING', tags: [], testCases: [{ input: '1', expectedOutput: '1', isHidden: false }, { input: '2', expectedOutput: '2', isHidden: true }] } as any;
  const theory = { ...coding, id: 'q2', title: 'Explain maps', questionType: 'THEORY', testCases: [] };

  beforeEach(() => {
    vi.stubGlobal('speechSynthesis', { cancel: vi.fn(), speak: vi.fn(), getVoices: vi.fn(() => []), addEventListener: vi.fn(), removeEventListener: vi.fn() });
    service = {
      executeCode: vi.fn(() => of({ verdict: 'Accepted', passed: 1, total: 1, testResults: [] })),
      aiInterviewerChat: vi.fn(() => of({ reply: 'Follow up' })),
      analyzeAnswer: vi.fn(() => of({ feedback: 'Good explanation', score: 85 })),
      endSession: vi.fn(() => of({ status: 'COMPLETED' }))
    };
    ws = { disconnect: vi.fn() };
    router = { navigate: vi.fn() };
    component = new InterviewSessionComponent(route, router, service, ws, auth);
    component.sessionId = 's1';
  });
  afterEach(() => vi.unstubAllGlobals());

  it('formats timer and progress state and changes panels', () => {
    component.secondsRemaining.set(65);
    expect(component.timerDisplay()).toBe('01:05');
    expect(component.timerWarning()).toBe(true);
    expect(component.timerDanger()).toBe(false);
    component.sessionPlan.set([coding, theory]);
    expect(component.progressPercent()).toBe(50);
    component.switchPanel('whiteboard');
    component.toggleSidePanel('chat');
    expect(component.activePanel()).toBe('whiteboard');
    expect(component.sidePanel()).toBe('chat');
    component.toggleSidePanel('chat');
    expect(component.sidePanel()).toBe('none');
  });

  it('runs visible cases and shows execution errors', () => {
    component.question.set(coding); component.currentCode.set('code');
    component.runCode();
    expect(service.executeCode).toHaveBeenCalledWith({ code: 'code', language: 'java', testCases: [{ input: '1', expectedOutput: '1' }] });
    expect(component.runResult()?.verdict).toBe('Accepted');
    service.executeCode.mockReturnValue(throwError(() => new Error('executor down')));
    component.runCode();
    expect(component.runResult()?.verdict).toBe('Error');
    expect(component.isRunning()).toBe(false);
  });

  it('submits theory answers and advances the question plan', () => {
    component.sessionPlan.set([theory, coding]); component.question.set(theory);
    component.theoryAnswer.set('A detailed answer');
    component.submitTheoryAnswer();
    expect(component.theorySubmitted()).toBe(true);
    expect(component.showNextQuestion()).toBe(true);
    component.nextQuestion();
    expect(component.question()).toBe(coding);
    expect(component.questionIndex()).toBe(1);
  });

  it('sends chat and uses a local fallback when the AI endpoint fails', () => {
    component.question.set(theory); component.chatInput = 'How?';
    component.sendChatMessage();
    expect(service.aiInterviewerChat).toHaveBeenCalledWith(expect.objectContaining({ candidateMessage: 'How?' }));
    expect(component.messages().at(-1)?.content).toBe('Follow up');
    service.aiInterviewerChat.mockReturnValue(throwError(() => new Error('offline')));
    component.chatInput = 'Again';
    component.sendChatMessage();
    expect(component.messages().at(-1)?.content).toContain('Good point!');
    expect(component.aiTyping()).toBe(false);
  });

  it('toggles offline media state, switches peer mode, and ends the session', () => {
    component.toggleMic(); component.toggleCam();
    expect(component.micMuted()).toBe(true);
    expect(component.camOff()).toBe(true);
    component.interviewMode.set('PEER'); component.startPeerWait();
    expect(component.peerWaiting()).toBe(true);
    component.fallbackToAiMode();
    expect(component.interviewMode()).toBe('AI');
    expect(component.peerWaiting()).toBe(false);
    component.endSession();
    expect(ws.disconnect).toHaveBeenCalled();
    expect(component.interviewDone()).toBe(true);
    component.goToReport();
    expect(router.navigate).toHaveBeenCalledWith(['/report', 's1']);
  });
});