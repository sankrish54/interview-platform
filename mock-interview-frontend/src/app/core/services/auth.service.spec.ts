import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideRouter } from '@angular/router';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let http: HttpTestingController;
  let navigate: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    const values = new Map<string, string>();
    vi.stubGlobal('localStorage', {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => values.set(key, value),
      removeItem: (key: string) => values.delete(key),
      clear: () => values.clear()
    });
    localStorage.clear();
    navigate = vi.fn(() => Promise.resolve(true));
    TestBed.configureTestingModule({
      providers: [AuthService, provideHttpClient(), provideHttpClientTesting(), provideRouter([])]
    });
    service = TestBed.inject(AuthService);
    (service as any).router = { navigate };
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    http.verify();
    localStorage.clear();
    vi.unstubAllGlobals();
  });

  it('logs in, persists tokens, and fetches the current user', () => {
    let result: unknown;
    service.login('user@example.com', 'password').subscribe(value => result = value);
    const login = http.expectOne('/api/auth/login');
    expect(login.request.body).toEqual({ email: 'user@example.com', password: 'password' });
    login.flush({ success: true, data: { accessToken: 'access', refreshToken: 'refresh', expiresIn: 60 } });

    const me = http.expectOne('/api/auth/me');
    const user = { id: 'u1', email: 'user@example.com', fullName: 'User', role: 'CANDIDATE', createdAt: 'now' };
    me.flush({ success: true, data: user });

    expect(result).toEqual({ success: true, data: { accessToken: 'access', refreshToken: 'refresh', expiresIn: 60 } });
    expect(service.user()).toEqual(user);
    expect(service.getAccessToken()).toBe('access');
    expect(service.isAuthenticated()).toBe(true);
    expect(service.loading()).toBe(false);
  });

  it('uses demo mode when registration cannot reach the backend', () => {
    let result: any;
    service.register('new@example.com', 'password', 'New Person').subscribe(value => result = value);
    http.expectOne('/api/auth/register').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(result.success).toBe(true);
    expect(service.user()?.email).toBe('new@example.com');
    expect(service.user()?.fullName).toBe('New Person');
    expect(service.isDemoMode()).toBe(true);
  });

  it('only uses demo login fallback for the demo account', () => {
    let error: unknown;
    service.login('other@example.com', 'password').subscribe({ error: value => error = value });
    http.expectOne('/api/auth/login').flush(null, { status: 503, statusText: 'Unavailable' });
    expect(error).toBeTruthy();
    expect(service.isAuthenticated()).toBe(false);
  });

  it('refreshes a real token and logs out by clearing state', () => {
    localStorage.setItem('mip_refresh_token', 'old-refresh');
    service.refreshToken().subscribe();
    const request = http.expectOne('/api/auth/refresh');
    expect(request.request.body).toEqual({ refreshToken: 'old-refresh' });
    request.flush({ success: true, data: { accessToken: 'new-access', refreshToken: 'new-refresh', expiresIn: 120 } });
    expect(service.getAccessToken()).toBe('new-access');

    service.logout();
    http.expectOne('/api/auth/logout').flush({ success: true });
    expect(service.isAuthenticated()).toBe(false);
    expect(localStorage.getItem('mip_access_token')).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/auth/login']);
  });
});