import { TestBed } from '@angular/core/testing';
import { HttpErrorResponse, HttpRequest, HttpResponse } from '@angular/common/http';
import { of, throwError } from 'rxjs';
import { AuthService } from '../services/auth.service';
import { authInterceptor } from './auth.interceptor';

describe('authInterceptor', () => {
  let auth: { getAccessToken: ReturnType<typeof vi.fn>; refreshToken: ReturnType<typeof vi.fn>; logout: ReturnType<typeof vi.fn> };
  beforeEach(() => {
    auth = { getAccessToken: vi.fn(), refreshToken: vi.fn(), logout: vi.fn() };
    TestBed.configureTestingModule({ providers: [{ provide: AuthService, useValue: auth }] });
  });

  const request = (url: string) => new HttpRequest('GET', url);

  it('adds a bearer token except for auth endpoints', () => {
    auth.getAccessToken.mockReturnValue('jwt');
    const next = vi.fn((req: HttpRequest<unknown>) => of(new HttpResponse({ body: req })));
    TestBed.runInInjectionContext(() => authInterceptor(request('/api/reports'), next as any)).subscribe();
    expect(next.mock.calls[0][0].headers.get('Authorization')).toBe('Bearer jwt');

    TestBed.runInInjectionContext(() => authInterceptor(request('/api/auth/login'), next as any)).subscribe();
    expect(next.mock.calls[1][0].headers.has('Authorization')).toBe(false);
  });

  it('refreshes once for a protected 401 and retries with the new token', () => {
    auth.getAccessToken.mockReturnValueOnce('old').mockReturnValue('new');
    auth.refreshToken.mockReturnValue(of({ success: true, data: {} }));
    const next = vi.fn()
      .mockReturnValueOnce(throwError(() => new HttpErrorResponse({ status: 401 })))
      .mockImplementation((req: HttpRequest<unknown>) => of(new HttpResponse({ body: req })));
    TestBed.runInInjectionContext(() => authInterceptor(request('/api/reports'), next as any)).subscribe();
    expect(auth.refreshToken).toHaveBeenCalledOnce();
    expect(next.mock.calls[1][0].headers.get('Authorization')).toBe('Bearer new');
  });

  it('propagates demo-mode errors without refreshing', () => {
    auth.getAccessToken.mockReturnValue('demo-token-offline');
    const error = new HttpErrorResponse({ status: 401 });
    let received: unknown;
    TestBed.runInInjectionContext(() => authInterceptor(request('/api/reports'), () => throwError(() => error)))
      .subscribe({ error: value => received = value });
    expect(received).toBe(error);
    expect(auth.refreshToken).not.toHaveBeenCalled();
  });
});