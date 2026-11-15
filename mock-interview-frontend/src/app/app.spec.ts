import { TestBed } from '@angular/core/testing';
import { App } from './app';
import { AuthService } from './core/services/auth.service';
import { Router } from '@angular/router';
import { of } from 'rxjs';

describe('App', () => {
  let authMock: any;
  let routerMock: any;

  beforeEach(async () => {
    authMock = {
      user: vi.fn(() => ({ fullName: 'Demo Candidate', email: 'demo@interviewai.dev' })),
      isAuthenticated: vi.fn(() => true),
      logout: vi.fn()
    };
    routerMock = {
      events: of(),
      navigate: vi.fn()
    };

    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: AuthService, useValue: authMock },
        { provide: Router, useValue: routerMock }
      ]
    }).compileComponents();
  });

  it('should create the app', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app).toBeTruthy();
    expect(app.title).toBe('InterviewAI');
  });

  it('should compute isAuthPage correctly', () => {
    const fixture = TestBed.createComponent(App);
    const app = fixture.componentInstance;
    expect(app.isAuthPage()).toBe(false);
  });
});
