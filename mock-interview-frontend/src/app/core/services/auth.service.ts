import { Injectable, signal, computed } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Router } from '@angular/router';
import { Observable, of, tap, catchError, throwError } from 'rxjs';
import { User, AuthTokens, ApiResponse } from '../models';

const TOKEN_KEY   = 'mip_access_token';
const REFRESH_KEY = 'mip_refresh_token';
const USER_KEY    = 'mip_user';

// ── Demo user (offline fallback) ─────────────────────────────────────────────
const DEMO_USER: User = {
  id: 'demo-user',
  email: 'demo@interviewai.dev',
  fullName: 'Demo Engineer',
  role: 'CANDIDATE',
  createdAt: new Date().toISOString()
};
const DEMO_TOKEN = 'demo-token-offline';

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly baseUrl = '/api/auth';

  // Reactive state with Angular signals
  private _user    = signal<User | null>(this.loadUser());
  private _loading = signal(false);

  readonly user            = this._user.asReadonly();
  readonly loading         = this._loading.asReadonly();
  readonly isAuthenticated = computed(() => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) return false;
    if (token === DEMO_TOKEN) return true;
    const user = this._user();
    if (!user) return false;
    return true;
  });

  constructor(private http: HttpClient, private router: Router) {}

  /**
   * Register: if backend is unavailable, automatically fall back to demo mode
   */
  register(email: string, password: string, fullName: string): Observable<ApiResponse<AuthTokens>> {
    this._loading.set(true);
    return this.http.post<ApiResponse<AuthTokens>>(`${this.baseUrl}/register`, { email, password, fullName })
      .pipe(
        tap({
          next: (res) => { this.persistTokens(res.data); this.fetchMe(); },
          error: () => this._loading.set(false),
          complete: () => this._loading.set(false)
        }),
        catchError(err => {
          // If backend is completely offline (ECONNREFUSED) — create offline demo user
          if (err.status === 0 || err.status === 502 || err.status === 503) {
            const demoUser: User = { ...DEMO_USER, email, fullName: fullName || 'Engineer' };
            this.setDemoUser(demoUser);
            this._loading.set(false);
            return of({ success: true, data: { accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN } as AuthTokens });
          }
          this._loading.set(false);
          return throwError(() => err);
        })
      );
  }

  /**
   * Login: if backend is unavailable AND demo credentials used, fall back to demo mode
   */
  login(email: string, password: string): Observable<ApiResponse<AuthTokens>> {
    this._loading.set(true);
    return this.http.post<ApiResponse<AuthTokens>>(`${this.baseUrl}/login`, { email, password })
      .pipe(
        tap({
          next: (res) => { this.persistTokens(res.data); this.fetchMe(); },
          error: () => this._loading.set(false),
          complete: () => this._loading.set(false)
        }),
        catchError(err => {
          // Backend offline — if it's the demo account, allow offline access
          if ((err.status === 0 || err.status === 502 || err.status === 503)
              && email === 'demo@interviewai.dev') {
            this.setDemoUser({ ...DEMO_USER });
            this._loading.set(false);
            return of({ success: true, data: { accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN } as AuthTokens });
          }
          this._loading.set(false);
          return throwError(() => err);
        })
      );
  }

  logout(): void {
    // Fire-and-forget: revoke the token server-side (H-3 JWT blacklist).
    // Local cleanup always runs regardless of whether the backend call succeeds.
    const token = this.getAccessToken();
    if (token && token !== DEMO_TOKEN) {
      this.http.post('/api/auth/logout', {}, {
        headers: { Authorization: `Bearer ${token}` }
      }).subscribe({ error: () => { /* ignore — local logout still proceeds */ } });
    }
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
    this.router.navigate(['/auth/login']);
  }

  /**
   * Clears all local auth state WITHOUT any HTTP calls.
   * Use from the auth interceptor when both tokens are already invalid —
   * avoids a circular HTTP → interceptor → HTTP loop.
   * Sets _user to null so isAuthenticated() immediately returns false,
   * preventing guestGuard from bouncing back to /dashboard.
   */
  logoutLocal(): void {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(REFRESH_KEY);
    localStorage.removeItem(USER_KEY);
    this._user.set(null);
  }


  getAccessToken(): string | null {
    return localStorage.getItem(TOKEN_KEY);
  }

  isDemoMode(): boolean {
    return localStorage.getItem(TOKEN_KEY) === DEMO_TOKEN;
  }

  refreshToken(): Observable<ApiResponse<AuthTokens>> {
    const refresh = localStorage.getItem(REFRESH_KEY);
    if (!refresh) return throwError(() => new Error('No refresh token'));
    if (refresh === DEMO_TOKEN) {
      // Demo mode — just return a no-op success
      return of({ success: true, data: { accessToken: DEMO_TOKEN, refreshToken: DEMO_TOKEN } as AuthTokens });
    }
    return this.http.post<ApiResponse<AuthTokens>>(`${this.baseUrl}/refresh`, { refreshToken: refresh })
      .pipe(tap(res => this.persistTokens(res.data)));
  }

  private setDemoUser(user: User): void {
    this._user.set(user);
    localStorage.setItem(TOKEN_KEY, DEMO_TOKEN);
    localStorage.setItem(REFRESH_KEY, DEMO_TOKEN);
    localStorage.setItem(USER_KEY, JSON.stringify(user));
  }

  private fetchMe(): void {
    this.http.get<ApiResponse<User>>(`${this.baseUrl}/me`).subscribe({
      next: (res) => {
        this._user.set(res.data);
        localStorage.setItem(USER_KEY, JSON.stringify(res.data));
      },
      error: () => {
        // If /me fails but we have a saved user, keep it
        const saved = this.loadUser();
        if (saved) this._user.set(saved);
      }
    });
  }

  private decodeJwt(token: string): User | null {
    try {
      const parts = token.split('.');
      if (parts.length < 2) return null;
      const b64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
      const pad = b64.padEnd(b64.length + (4 - (b64.length % 4)) % 4, '=');
      const json = decodeURIComponent(
        atob(pad)
          .split('')
          .map(c => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
          .join('')
      );
      const payload = JSON.parse(json);

      // Guard: check if the token has expired (allow 60s clock skew buffer)
      if (payload.exp && (payload.exp * 1000 + 60000) <= Date.now()) {
        return null;
      }

      return {
        id:        payload.sub      ?? '',
        email:     payload.email    ?? '',
        fullName:  payload.fullName ?? payload.name ?? payload.email ?? 'Candidate',
        role:      payload.role     ?? 'CANDIDATE',
        createdAt: new Date().toISOString()
      };
    } catch {
      return null;
    }
  }

  private persistTokens(tokens: AuthTokens): void {
    localStorage.setItem(TOKEN_KEY,   tokens.accessToken);
    localStorage.setItem(REFRESH_KEY, tokens.refreshToken);

    const user = this.decodeJwt(tokens.accessToken);
    if (user) {
      localStorage.setItem(USER_KEY, JSON.stringify(user));
      this._user.set(user);
    }
  }

  private loadUser(): User | null {
    try {
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token) return null;
      if (token === DEMO_TOKEN) {
        const raw = localStorage.getItem(USER_KEY);
        return raw ? JSON.parse(raw) : DEMO_USER;
      }
      const decoded = this.decodeJwt(token);
      if (decoded) return decoded;

      // Fallback: if token expired or could not decode, check if cached user is in localStorage
      const raw = localStorage.getItem(USER_KEY);
      if (raw) {
        try { return JSON.parse(raw); } catch {}
      }
      return null;
    } catch { return null; }
  }
}
