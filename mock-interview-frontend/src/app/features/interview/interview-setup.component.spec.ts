import { InterviewSetupComponent } from './interview-setup.component';
import { of, throwError } from 'rxjs';

describe('InterviewSetupComponent', () => {
  let service: any; let router: any; let component: InterviewSetupComponent;
  beforeEach(() => {
    sessionStorage.clear();
    service = { createInterview: vi.fn(() => of({ data: { id: 'i1' } })), startSession: vi.fn(() => of({ data: { id: 's1' } })) };
    router = { navigate: vi.fn() };
    component = new InterviewSetupComponent(service, router);
  });
  afterEach(() => sessionStorage.clear());

  it('maps Java backend to mixed and starts a session with persisted settings', () => {
    component.type.set('JAVA_BACKEND'); component.timeLimitMin.set(60); component.experienceLevel.set('SENIOR');
    component.startInterview();
    expect(service.createInterview).toHaveBeenCalledWith({ mode: 'AI', type: 'MIXED', timeLimitMin: 60 });
    expect(service.startSession).toHaveBeenCalledWith('i1', 60);
    expect(router.navigate).toHaveBeenCalledWith(['/interview', 's1']);
    expect(sessionStorage.getItem('interviewType')).toBe('JAVA_BACKEND');
    expect(component.loading()).toBe(true);
  });

  it('reports missing IDs and supports the offline demo route', () => {
    service.createInterview.mockReturnValue(of({ data: {} }));
    component.startInterview();
    expect(component.errorMsg()).toContain('unexpected response');
    expect(component.loading()).toBe(false);
    component.startDemoInterview();
    expect(router.navigate).toHaveBeenCalledWith(['/interview', 'demo']);
  });

  it('reports create and session failures', () => {
    service.createInterview.mockReturnValue(throwError(() => ({ message: 'down' })));
    component.startInterview();
    expect(component.errorMsg()).toContain('Could not create interview: down');
    service.createInterview.mockReturnValue(of({ data: { id: 'i1' } }));
    service.startSession.mockReturnValue(throwError(() => ({ message: 'timeout' })));
    component.startInterview();
    expect(component.errorMsg()).toContain('Could not start session: timeout');
  });
});