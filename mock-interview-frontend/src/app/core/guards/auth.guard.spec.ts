import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { authGuard, guestGuard } from './auth.guard';
import { AuthService } from '../services/auth.service';

describe('auth guards', () => {
  const route = {} as any;
  const state = { url: '/dashboard' } as any;
  let auth: { isAuthenticated: ReturnType<typeof vi.fn>; getAccessToken: ReturnType<typeof vi.fn> };
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    auth = { isAuthenticated: vi.fn(), getAccessToken: vi.fn(() => null) };
    navigate = vi.fn();
    TestBed.configureTestingModule({ providers: [
      { provide: AuthService, useValue: auth },
      { provide: Router, useValue: { navigate } }
    ] });
  });

  it('allows authenticated users and redirects guests with the return URL', () => {
    auth.isAuthenticated.mockReturnValue(true);
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(true);
    expect(navigate).not.toHaveBeenCalled();

    auth.isAuthenticated.mockReturnValue(false);
    expect(TestBed.runInInjectionContext(() => authGuard(route, state))).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/auth/login'], { queryParams: { returnUrl: '/dashboard' } });
  });

  it('allows guests and redirects authenticated users away from guest routes', () => {
    auth.isAuthenticated.mockReturnValue(false);
    expect(TestBed.runInInjectionContext(() => guestGuard(route, state))).toBe(true);
    auth.isAuthenticated.mockReturnValue(true);
    expect(TestBed.runInInjectionContext(() => guestGuard(route, state))).toBe(false);
    expect(navigate).toHaveBeenCalledWith(['/dashboard']);
  });
});